import { isStepCount, ToolLoopAgent } from 'ai'
import { and, asc, desc, eq, inArray } from 'drizzle-orm'
import { after, NextResponse } from 'next/server'
import { z } from 'zod'
import { getCurrentAccount } from '@/lib/auth/admin'
import { ADMINISTRATOR_CONTACTS } from '@/lib/auth/admin-policy'
import {
  AI_CONFIGURATION_ERROR,
  getChatGroqModels,
  getChatGroqVisionModels,
  getGoogleLiveSearchTool,
  getGoogleModel,
  getGroqLiveSearchTool,
} from '@/lib/ai/groq'
import { getChatProviderOptions } from '@/lib/ai/chat-provider-options'
import { buildChatSystemPrompt } from '@/lib/ai/chat-system-prompt'
import { maxChatConversationCharacters, maxChatHistoryMessages, selectChatHistory } from '@/lib/ai/chat-history'
import { shouldUseLiveSearch } from '@/lib/ai/live-search'
import { getAiProviderGate, getAiProviderQueueTimeoutMs, isRetryableProviderError } from '@/lib/ai/provider-resilience'
import { sleep } from '@/lib/network-resilience'
import { getChatResponseLanguageInstruction } from '@/lib/speech-language'
import { extractResumeText } from '@/lib/resume-parser'
import { getResumeFileExtension } from '@/lib/resume-file-types'
import { createChatTools, createPendingChatAction } from '@/lib/ai/chat-tools'
import { appendPendingActionsMarker, parsePendingActionsMarker, type PendingChatAction } from '@/lib/chat-action-approval'
import { db } from '@/lib/db'
import { recordAgentActivity } from '@/lib/agent-activity'
import { getFeatureUpgradeMessage, getMembershipContext, getUsageLimitMessage, releaseMonthlyUsage, reserveMonthlyUsage } from '@/lib/membership'
import { chatConversations, chatMessages } from '@/lib/db/schema'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 60

const maxChatRequestBytes = 4_000_000
const imageMediaTypeByDataUrlPrefix: Record<string, string> = {
  'data:image/jpeg;base64,': 'image/jpeg',
  'data:image/png;base64,': 'image/png',
  'data:image/webp;base64,': 'image/webp',
}

const requestSchema = z.object({
  conversationId: z.string().uuid().nullable().optional(),
  editMessageId: z.string().uuid().optional(),
  message: z.object({
    content: z.string().trim().max(5_000),
    attachmentName: z.string().trim().max(255).optional(),
    attachmentKind: z.enum(['image', 'file']).optional(),
    attachmentText: z.string().max(8_000).optional(),
    imageDataUrl: z.string().max(2_500_000).optional(),
    attachmentDataUrl: z.string().max(4_200_000).optional(),
  }).strict(),
  think: z.boolean().optional().default(false),
}).strict()

export async function GET() {
  const current = await getCurrentAccount()
  if (!current.authenticated || !current.account?.id) {
    return NextResponse.json({ error: 'Sign in to view chat history.' }, { status: 401 })
  }

  const conversations = await db
    .select({ id: chatConversations.id, title: chatConversations.title, createdAt: chatConversations.createdAt, updatedAt: chatConversations.updatedAt, isPinned: chatConversations.isPinned })
    .from(chatConversations)
    .where(eq(chatConversations.userId, current.account.id))
    .orderBy(desc(chatConversations.isPinned), desc(chatConversations.updatedAt))

  return NextResponse.json({ conversations })
}

export async function POST(request: Request) {
  const current = await getCurrentAccount()
  if (!current.authenticated) {
    if (current.sessionUnavailable) {
      return NextResponse.json({ error: 'Your session could not be verified. Please try again.', code: 'SESSION_UNAVAILABLE' }, { status: 503 })
    }
    return NextResponse.json({ error: 'Sign in to use AI CHATBOT.' }, { status: 401 })
  }
  if (!current.account?.id) {
    return NextResponse.json({ error: 'You are signed in, but your account could not be found. Please contact support.', code: 'ACCOUNT_UNAVAILABLE' }, { status: 503 })
  }

  const declaredBytes = Number(request.headers.get('content-length') ?? '')
  if (Number.isFinite(declaredBytes) && declaredBytes > maxChatRequestBytes) {
    return NextResponse.json({ error: 'That attachment is too large to send. Choose a smaller image and try again.' }, { status: 413 })
  }

  let rawBody: string
  try {
    rawBody = await request.text()
  } catch {
    return NextResponse.json({ error: 'Send a valid chat message.' }, { status: 400 })
  }
  if (rawBody.length > maxChatRequestBytes) {
    return NextResponse.json({ error: 'That attachment is too large to send. Choose a smaller image and try again.' }, { status: 413 })
  }

  let body: unknown
  try {
    body = JSON.parse(rawBody)
  } catch {
    return NextResponse.json({ error: 'Send a valid chat message.' }, { status: 400 })
  }

  const parsed = requestSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Your message is too long or could not be read. If you attached an image, try a smaller photo.' }, { status: 400 })
  }
  const userMessage = parsed.data.message
  if (parsed.data.editMessageId && !parsed.data.conversationId) {
    return NextResponse.json({ error: 'This message can no longer be edited.' }, { status: 400 })
  }

  const membershipContext = await getMembershipContext(current.account, { includeUsage: false })
  const memberPlan = membershipContext.membership?.plan
  if (!membershipContext.isAdmin && !memberPlan?.allowAiChat) {
    return NextResponse.json({ error: getFeatureUpgradeMessage(memberPlan?.code ?? 'FREE', 'AI chat') }, { status: 403 })
  }
  const hasImage = Boolean(userMessage.imageDataUrl)
  const hasFile = Boolean(userMessage.attachmentDataUrl)
  if ((hasImage || hasFile) && !membershipContext.isAdmin && !memberPlan?.allowFileUploads) {
    return NextResponse.json({ error: getFeatureUpgradeMessage(memberPlan?.code ?? 'FREE', 'Image and document uploads') }, { status: 403 })
  }
  if (parsed.data.think && !membershipContext.isAdmin && !memberPlan?.allowAdvancedModels) {
    return NextResponse.json({ error: getFeatureUpgradeMessage(memberPlan?.code ?? 'FREE', 'Think mode and advanced AI models') }, { status: 403 })
  }
  if (hasFile && !membershipContext.isAdmin && (!memberPlan?.allowDocumentAnalysis || memberPlan.monthlyDocumentLimit === 0)) {
    return NextResponse.json({ error: getFeatureUpgradeMessage(memberPlan?.code ?? 'FREE', 'Document analysis') }, { status: 403 })
  }
  if (hasImage && !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/.test(userMessage.imageDataUrl!)) {
    return NextResponse.json({ error: 'That image could not be read. Choose a JPG, PNG, or WEBP image and try again.' }, { status: 400 })
  }
  if (hasFile && (!userMessage.attachmentName || !getResumeFileExtension(userMessage.attachmentName))) {
    return NextResponse.json({ error: 'That document format is not supported. Choose a PDF, Word, PowerPoint, Excel, OpenDocument, EPUB, RTF, CSV, HTML, Markdown, JSON, or text file.' }, { status: 400 })
  }

  let extractedAttachmentText = userMessage.attachmentText
  if (hasFile) {
    const fileMatch = /^data:[^;,]+;base64,([A-Za-z0-9+/]+=*)$/.exec(userMessage.attachmentDataUrl!)
    if (!fileMatch) return NextResponse.json({ error: 'That document could not be read. Choose another file and try again.' }, { status: 400 })
    const fileBytes = Buffer.from(fileMatch[1], 'base64')
    if (!fileBytes.length || fileBytes.byteLength > 3 * 1024 * 1024) {
      return NextResponse.json({ error: 'Choose a non-empty document smaller than 4 MB.' }, { status: 400 })
    }
    try {
      extractedAttachmentText = (await extractResumeText(userMessage.attachmentName!, new Uint8Array(fileBytes))).slice(0, 8_000)
      if (!extractedAttachmentText.trim()) throw new Error('No readable text found.')
    } catch {
      return NextResponse.json({ error: 'This document has no readable text or uses an unsupported format. Try a text-based PDF, DOCX, PPTX, or XLSX file.' }, { status: 422 })
    }
  }

  if (!userMessage.content.trim() && !extractedAttachmentText?.trim() && !hasImage) {
    return NextResponse.json({ error: 'Write a message or attach a file.' }, { status: 400 })
  }

  const allowAdvancedModels = membershipContext.isAdmin || Boolean(memberPlan?.allowAdvancedModels)
  const liveSearchEnabled = !hasImage && shouldUseLiveSearch(userMessage.content)
  const groqModels = getChatGroqModels(allowAdvancedModels)
  const googleModel = getGoogleModel(allowAdvancedModels)
  const groqSearchTool = getGroqLiveSearchTool()
  const googleSearchTool = googleModel ? getGoogleLiveSearchTool() : null
  const imageMediaType = hasImage
    ? imageMediaTypeByDataUrlPrefix[Object.keys(imageMediaTypeByDataUrlPrefix).find((prefix) => userMessage.imageDataUrl!.startsWith(prefix)) ?? '']
    : undefined
  const modelCandidates = hasImage
    ? [
        ...getChatGroqVisionModels().map((model) => ({ model, searchTool: null })),
        ...(googleModel ? [{ model: googleModel, searchTool: null }] : []),
      ]
    : [
        ...groqModels.map((model) => ({ model, searchTool: groqSearchTool })),
        ...(googleModel && googleSearchTool ? [{ model: googleModel, searchTool: googleSearchTool }] : []),
      ]
  if (modelCandidates.length === 0) {
    return NextResponse.json({ error: AI_CONFIGURATION_ERROR }, { status: 503 })
  }

  const loadConversationMessages = (ownedConversationId: string) =>
    parsed.data.editMessageId
      ? db
          .select({ id: chatMessages.id, role: chatMessages.role, content: chatMessages.content, attachmentName: chatMessages.attachmentName })
          .from(chatMessages)
          .where(and(eq(chatMessages.conversationId, ownedConversationId), eq(chatMessages.userId, current.account.id)))
          .orderBy(asc(chatMessages.createdAt))
      : db
          .select({ id: chatMessages.id, role: chatMessages.role, content: chatMessages.content, attachmentName: chatMessages.attachmentName })
          .from(chatMessages)
          .where(and(eq(chatMessages.conversationId, ownedConversationId), eq(chatMessages.userId, current.account.id)))
          .orderBy(desc(chatMessages.createdAt))
          .limit(maxChatHistoryMessages)
          .then((rows) => rows.reverse())

  let conversationId = parsed.data.conversationId ?? null
  let conversationMessages: Awaited<ReturnType<typeof loadConversationMessages>> = []
  if (conversationId) {
    const [conversationRows, messages] = await Promise.all([
      db
        .select({ id: chatConversations.id })
        .from(chatConversations)
        .where(and(eq(chatConversations.id, conversationId), eq(chatConversations.userId, current.account.id)))
        .limit(1),
      loadConversationMessages(conversationId),
    ])
    if (conversationRows.length === 0) return NextResponse.json({ error: 'This conversation is not available.' }, { status: 404 })
    conversationMessages = messages
  }

  const editIndex = parsed.data.editMessageId
    ? conversationMessages.findIndex((message) => message.id === parsed.data.editMessageId)
    : -1
  if (parsed.data.editMessageId && editIndex < 0) {
    return NextResponse.json({ error: 'This message is not available to edit.' }, { status: 404 })
  }
  if (editIndex >= 0) {
    const editedMessage = conversationMessages[editIndex]
    if (editedMessage.role !== 'user') {
      return NextResponse.json({ error: 'Only your own prompts can be edited.' }, { status: 400 })
    }
    if (hasImage || hasFile) {
      return NextResponse.json({ error: 'Remove the attachment before editing this prompt.' }, { status: 400 })
    }
  }

  const priorMessages = (editIndex >= 0 ? conversationMessages.slice(0, editIndex) : conversationMessages)
    .map((message) => ({ role: message.role as 'user' | 'assistant', content: parsePendingActionsMarker(message.content).content }))

  const newMessageContent = extractedAttachmentText
    ? `${userMessage.content}\n\n[Attached file: ${userMessage.attachmentName || 'attachment'}]\n${extractedAttachmentText}`
    : userMessage.content || (hasImage ? 'Please analyze the attached image.' : '')
  const selectedPriorMessages = selectChatHistory(priorMessages, newMessageContent.length)
  const modelMessages = [
    ...selectedPriorMessages.map((message) => ({ role: message.role as 'user' | 'assistant', content: message.content })),
    {
      role: 'user' as const,
      content: hasImage
        ? [
            { type: 'text' as const, text: newMessageContent },
            { type: 'file' as const, data: userMessage.imageDataUrl!, mediaType: imageMediaType ?? 'image/jpeg' },
          ]
        : newMessageContent,
    },
  ]
  const totalCharacters = modelMessages.reduce((total, message) => total + (typeof message.content === 'string' ? message.content.length : newMessageContent.length), 0)
  if (totalCharacters > maxChatConversationCharacters) {
    return NextResponse.json({ error: 'Keep each conversation under 20,000 characters.' }, { status: 400 })
  }

  let chatUsageReserved = false
  let documentUsageReserved = false
  if (!membershipContext.isAdmin) {
    const planCode = memberPlan?.code ?? 'FREE'
    const chatLimit = memberPlan?.monthlyChatLimit ?? 0
    const chatReservation = await reserveMonthlyUsage(current.account.id, 'chat_messages', chatLimit)
    if (!chatReservation.allowed) {
      return NextResponse.json({ error: getUsageLimitMessage(planCode, 'AI chat messages', chatLimit) }, { status: 429 })
    }
    chatUsageReserved = true

    if (hasFile) {
      const documentLimit = memberPlan?.monthlyDocumentLimit ?? 0
      const documentReservation = await reserveMonthlyUsage(current.account.id, 'document_generations', documentLimit)
      if (!documentReservation.allowed) {
        await releaseMonthlyUsage(current.account.id, 'chat_messages')
        chatUsageReserved = false
        return NextResponse.json({ error: getUsageLimitMessage(planCode, 'document analyses', documentLimit) }, { status: 429 })
      }
      documentUsageReserved = true
    }
  }

  if (!conversationId) {
    const title = (userMessage.content || userMessage.attachmentName || 'New chat').slice(0, 90)
    const [conversation] = await db
      .insert(chatConversations)
      .values({ userId: current.account.id, title })
      .returning({ id: chatConversations.id })
    conversationId = conversation.id
  }

  let savedUserMessageId = parsed.data.editMessageId ?? ''
  if (editIndex >= 0 && parsed.data.editMessageId) {
    const laterMessageIds = conversationMessages.slice(editIndex + 1).map((message) => message.id)
    await db.transaction(async (transaction) => {
      await transaction
        .update(chatMessages)
        .set({ content: userMessage.content, attachmentName: null })
        .where(and(
          eq(chatMessages.id, parsed.data.editMessageId!),
          eq(chatMessages.conversationId, conversationId),
          eq(chatMessages.userId, current.account.id),
        ))

      if (laterMessageIds.length) {
        await transaction
          .delete(chatMessages)
          .where(and(
            eq(chatMessages.conversationId, conversationId),
            eq(chatMessages.userId, current.account.id),
            inArray(chatMessages.id, laterMessageIds),
          ))
      }

      await transaction
        .update(chatConversations)
        .set({ updatedAt: new Date() })
        .where(and(eq(chatConversations.id, conversationId), eq(chatConversations.userId, current.account.id)))
    })
  } else {
    const [[savedUserMessage]] = await Promise.all([
      db.insert(chatMessages).values({
        conversationId,
        userId: current.account.id,
        role: 'user',
        content: userMessage.content,
        attachmentName: userMessage.attachmentName ?? null,
      }).returning({ id: chatMessages.id }),
      db
        .update(chatConversations)
        .set({ updatedAt: new Date() })
        .where(and(eq(chatConversations.id, conversationId), eq(chatConversations.userId, current.account.id))),
    ])
    savedUserMessageId = savedUserMessage.id
  }

  const activitySummary = userMessage.content.trim()
    || (userMessage.attachmentName ? `Attached ${userMessage.attachmentName}` : hasImage ? 'Submitted an image for analysis' : 'Submitted an agent request')
  after(async () => {
    try {
      await recordAgentActivity({
        userId: current.account.id,
        conversationId,
        messageId: savedUserMessageId,
        eventType: editIndex >= 0 ? 'chat_prompt_edited' : 'chat_prompt',
        summary: activitySummary,
        details: {
          attachmentName: userMessage.attachmentName ?? null,
          attachmentKind: hasImage ? 'image' : hasFile ? 'file' : null,
          edited: editIndex >= 0,
        },
      })
    } catch (activityError) {
      console.error('AI CHATBOT prompt activity could not be recorded:', activityError)
    }
  })

  const encoder = new TextEncoder()
  const chatTools = hasImage || (!membershipContext.isAdmin && !memberPlan?.allowAgentTools)
    ? undefined
    : createChatTools(current.account.id, new URL(request.url).origin, userMessage.content)
  const streamDeadline = Date.now() + 50_000
  const providerGate = getAiProviderGate()
  const providerQueueTimeoutMs = getAiProviderQueueTimeoutMs()
  const responseStream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let answer = ''
      let producedAnyOutput = false
      let streamClosed = false
      const closeStream = () => {
        if (streamClosed) return
        streamClosed = true
        try {
          controller.close()
        } catch {
          // The stream was already closed or cancelled by the client.
        }
      }
      const assistantMessageId = crypto.randomUUID()
      const releaseReservedUsage = async () => {
        if (membershipContext.isAdmin) return
        try {
          if (chatUsageReserved) {
            await releaseMonthlyUsage(current.account.id, 'chat_messages')
            chatUsageReserved = false
          }
          if (documentUsageReserved) {
            await releaseMonthlyUsage(current.account.id, 'document_generations')
            documentUsageReserved = false
          }
        } catch (error) {
          console.error('AI CHATBOT failed to release usage after an unsuccessful response:', error)
        }
      }
      const saveAnswer = async () => {
        if (!answer.trim()) return
        try {
          await db.insert(chatMessages).values({
            id: assistantMessageId,
            conversationId,
            userId: current.account.id,
            role: 'assistant',
            content: answer,
          })
          await db
            .update(chatConversations)
            .set({ updatedAt: new Date() })
            .where(and(eq(chatConversations.id, conversationId), eq(chatConversations.userId, current.account.id)))

          const parsedAnswer = parsePendingActionsMarker(answer)
          await recordAgentActivity({
            userId: current.account.id,
            conversationId,
            messageId: assistantMessageId,
            eventType: 'assistant_reply',
            summary: parsedAnswer.content,
            details: { pendingApprovalCount: parsedAnswer.actions.length },
          })
          await Promise.all(parsedAnswer.actions.map((action) => recordAgentActivity({
            userId: current.account.id,
            conversationId,
            messageId: assistantMessageId,
            eventType: 'agent_action_requested',
            status: 'pending',
            summary: `Awaiting approval: ${action.type.replaceAll('-', ' ')}.`,
            details: { actionType: action.type },
          })))
        } catch (error) {
          console.error('AI CHATBOT reply could not be saved:', error)
        }
      }

      for (const [index, candidate] of modelCandidates.entries()) {
        if (Date.now() >= streamDeadline - 1_500) break
        const { model, searchTool } = candidate

        for (let attempt = 1; attempt <= 2; attempt += 1) {
          let hasStartedResponse = false
          let releaseProviderSlot: (() => void) | null = null
          try {
            releaseProviderSlot = await providerGate.acquire({ signal: request.signal, timeoutMs: providerQueueTimeoutMs })
            if (!releaseProviderSlot) {
              if (request.signal.aborted) {
                await releaseReservedUsage()
                await saveAnswer()
                closeStream()
                return
              }
              const busy = 'AI CHATBOT is handling a high volume of requests right now. This request was not charged. Please try again in a few seconds.'
              answer += busy
              controller.enqueue(encoder.encode(busy))
              await releaseReservedUsage()
              await saveAnswer()
              closeStream()
              return
            }
          try {
          const responseLanguageInstruction = getChatResponseLanguageInstruction(
            userMessage.content,
            selectedPriorMessages.filter((message) => message.role === 'user').map((message) => message.content),
          )
          const modelTools = {
            ...(chatTools ?? {}),
            ...(liveSearchEnabled && searchTool ? { webSearch: searchTool } : {}),
          }
          const agent = new ToolLoopAgent({
            model,
            ...(Object.keys(modelTools).length ? { tools: modelTools } : {}),
            ...(chatTools ? {
              toolApproval: {
                setPortfolioVisibility: 'user-approval',
                sendEmail: 'user-approval',
                createCalendarEvent: 'user-approval',
              },
            } : {}),
            stopWhen: isStepCount(5),
            // gpt-oss reasoning tokens count toward maxOutputTokens, so the cap must leave room for the visible answer.
            maxOutputTokens: parsed.data.think ? 3_600 : 1_600,
            // The retry loop below owns provider retries; SDK retries would only stack extra backoff on top.
            maxRetries: 0,
            providerOptions: getChatProviderOptions(model, parsed.data.think),
            instructions: buildChatSystemPrompt({
              administratorNames: ADMINISTRATOR_CONTACTS.map(({ name }) => name).join(" and "),
              think: parsed.data.think,
              utcNow: new Date().toISOString(),
              responseLanguageInstruction,
            }),
          })
          const result = await agent.stream({
            messages: modelMessages,
            abortSignal: request.signal,
          })

          try {
            for await (const chunk of result.textStream) {
              hasStartedResponse = true
              producedAnyOutput = true
              answer += chunk
              controller.enqueue(encoder.encode(chunk))
            }
          } catch (error) {
            if (!(error instanceof Error && error.name === 'AI_NoOutputGeneratedError')) throw error
          }

          const pendingActions: PendingChatAction[] = []
          let sawApprovalRequest = false
          for (const part of await result.content) {
            if (part.type !== 'tool-approval-request' || part.isAutomatic) continue
            sawApprovalRequest = true
            const pendingAction = await createPendingChatAction(
              part.toolCall.toolName,
              part.toolCall.input,
              current.account.id,
              userMessage.content,
            )
            if (pendingAction) pendingActions.push(pendingAction)
          }

          if (pendingActions.length) {
            const note = pendingActions.length === 1
              ? '\n\nThis action is pending your approval. It has not been performed yet.'
              : '\n\nThese actions are pending your approval. None has been performed yet.'
            answer += note
            controller.enqueue(encoder.encode(note))
            const marker = appendPendingActionsMarker('', assistantMessageId, pendingActions)
            answer += marker
            controller.enqueue(encoder.encode(marker))
            hasStartedResponse = true
            producedAnyOutput = true
          } else if (sawApprovalRequest) {
            const note = '\n\nI could not safely prepare this action from your request. No changes were made. Please specify the exact action you want.'
            answer += note
            controller.enqueue(encoder.encode(note))
            hasStartedResponse = true
            producedAnyOutput = true
          }

          if (!answer.trim()) throw new Error('The provider returned neither a text response nor an approval request.')
          await saveAnswer()
          closeStream()
          return
          } finally {
            releaseProviderSlot?.()
          }
        } catch (error) {
          console.error(`AI CHATBOT provider ${index + 1} attempt ${attempt} failed:`, error)
          if (request.signal.aborted) {
            if (!producedAnyOutput) await releaseReservedUsage()
            await saveAnswer()
            closeStream()
            return
          }
          const canRetrySameProvider = !hasStartedResponse
            && attempt < 2
            && isRetryableProviderError(error)
            && Date.now() < streamDeadline - 1_500
          if (canRetrySameProvider) {
            await sleep(Math.min(1_200, 300 * attempt) * (0.75 + Math.random() * 0.5), request.signal)
            continue
          }
          if (hasStartedResponse || index === modelCandidates.length - 1 || Date.now() >= streamDeadline - 1_500) {
            if (!producedAnyOutput) await releaseReservedUsage()
            const fallback = hasStartedResponse
              ? '\n\nAI CHATBOT could not finish this response. Please try again.'
              : '\n\nAI CHATBOT could not reach an available AI provider. This request was not charged. Please try again later.'
            answer += fallback
            controller.enqueue(encoder.encode(fallback))
            await saveAnswer()
            closeStream()
            return
          }
        }
        }
      }

      // Every provider attempt was exhausted or the time budget ran out before a reply finished.
      if (!producedAnyOutput) await releaseReservedUsage()
      const fallback = answer.trim()
        ? '\n\nAI CHATBOT could not finish this response. Please try again.'
        : '\n\nAI CHATBOT could not reach an available AI provider. This request was not charged. Please try again later.'
      answer += fallback
      try {
        controller.enqueue(encoder.encode(fallback))
      } catch {
        // The client disconnected before the fallback could be sent.
      }
      await saveAnswer()
      closeStream()
    },
    cancel() {
      // The request abort signal and provider finally-block handle cleanup after a client disconnect.
    },
  })

  return new Response(responseStream, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      'X-Accel-Buffering': 'no',
      'X-Conversation-Id': conversationId,
      'X-User-Message-Id': savedUserMessageId,
    },
  })
}
