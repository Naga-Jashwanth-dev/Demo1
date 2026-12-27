import { createGoogleGenerativeAI } from '@ai-sdk/google'
import { del, put } from '@vercel/blob'
import { generateImage } from 'ai'
import { Buffer } from 'node:buffer'
import { and, eq } from 'drizzle-orm'
import { NextResponse } from 'next/server'
import { z } from 'zod'
import { getCurrentAccount } from '@/lib/auth/admin'
import { getAiProviderGate, getAiProviderQueueTimeoutMs, retryProviderOperation } from '@/lib/ai/provider-resilience'
import { db } from '@/lib/db'
import { recordAgentActivity } from '@/lib/agent-activity'
import { getFeatureUpgradeMessage, getMembershipContext, getUsageLimitMessage, releaseMonthlyUsage, reserveMonthlyUsage } from '@/lib/membership'
import { chatConversations, chatMessages } from '@/lib/db/schema'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 60

const imageRequestSchema = z.object({
  conversationId: z.string().uuid().nullable().optional(),
  prompt: z.string().trim().min(1).max(5_000),
}).strict()

function validateGeneratedImage(bytes: Uint8Array, mediaType: string) {
  const imageBytes = Buffer.from(bytes)
  const signatures: Record<string, Buffer> = {
    'image/png': Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    'image/jpeg': Buffer.from([0xff, 0xd8, 0xff]),
    'image/webp': Buffer.from('RIFF'),
  }
  const signature = signatures[mediaType]
  const hasSignature = mediaType === 'image/webp'
    ? imageBytes.subarray(8, 12).toString() === 'WEBP'
    : Boolean(signature && imageBytes.subarray(0, signature.length).equals(signature))
  if (!signature || imageBytes.byteLength === 0 || imageBytes.byteLength > 10 * 1024 * 1024 || !hasSignature) {
    throw new Error('The image provider returned an empty, oversized, or invalid image.')
  }
  return imageBytes
}

async function generateProfessionalImage(prompt: string) {
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID?.trim()
  const apiToken = process.env.CLOUDFLARE_API_TOKEN?.trim()
  if (!accountId || !apiToken) {
    throw new Error('CLOUDFLARE_ACCOUNT_ID or CLOUDFLARE_API_TOKEN is missing in Vercel.')
  }

    const qualityPrompt = `Create a polished, professional image that closely follows this creative brief. Make the composition intentional, the lighting and materials convincing, and the details crisp. Avoid adding captions, watermarks, or unrelated elements unless the brief asks for them.\n\nCreative brief: ${prompt}`

  const cfEndpoint = [
    'https://api.' + 'cloudflare.com',
    'client',
    'v4',
    'accounts',
    encodeURIComponent(accountId),
    'ai',
    'run',
    '@cf',
    'black-forest-labs',
    'flux-1-schnell',
  ].join('/')

  const response = await fetch(cfEndpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ prompt: qualityPrompt, steps: 3 }),
    signal: AbortSignal.timeout(25_000),
  })

  const responseText = await response.text()
  if (!response.ok || responseText.length > 14_000_000) {
    throw new Error(`Cloudflare image provider failed with status ${response.status}: ${responseText.slice(0, 120)}`)
  }

  const result = JSON.parse(responseText) as { success?: boolean; result?: { image?: unknown } }
  const encodedImage = result.success === true ? result.result?.image : undefined
  if (typeof encodedImage !== 'string' || encodedImage.length > 14_000_000) {
    throw new Error('Cloudflare returned an invalid or oversized image.')
  }

  const imageBytes = Buffer.from(encodedImage, 'base64')
  const mediaType = imageBytes[0] === 0x89 && imageBytes[1] === 0x50 ? 'image/png' : 'image/jpeg'
  return { imageBytes: validateGeneratedImage(imageBytes, mediaType), mediaType }
}

const geminiImageModelIds = ['gemini-3.1-flash-image-preview', 'gemini-2.5-flash-image'] as const

function detectImageMediaType(mediaType: string | undefined, bytes: Buffer) {
  if (mediaType === 'image/png' || mediaType === 'image/jpeg' || mediaType === 'image/webp') return mediaType
  if (bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return 'image/png'
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg'
  if (bytes.length >= 12 && bytes.subarray(8, 12).toString() === 'WEBP') return 'image/webp'
  return null
}

async function generateGeminiImage(prompt: string) {
  const apiKey = process.env.GOOGLE_GENERATIVE_AI_API_KEY?.trim()
  if (!apiKey) throw new Error('GOOGLE_GENERATIVE_AI_API_KEY is not configured.')

  const google = createGoogleGenerativeAI({ apiKey })
  let lastError: unknown
  for (const modelId of geminiImageModelIds) {
    try {
      const result = await generateImage({
        model: google.image(modelId),
        prompt: `Create a polished, professional image that closely follows this creative brief. Make the composition intentional, the lighting and materials convincing, and the details crisp. Avoid adding captions, watermarks, or unrelated elements unless the brief asks for them.\n\nCreative brief: ${prompt}`,
        maxRetries: 0,
        abortSignal: AbortSignal.timeout(25_000),
      })
      const file = result.images[0] ?? result.image
      if (!file) throw new Error('Gemini returned no image.')
      const imageBytes = Buffer.from(file.uint8Array)
      const mediaType = detectImageMediaType(file.mediaType, imageBytes)
      if (!mediaType) throw new Error('Gemini returned an unsupported image format.')
      return { imageBytes: validateGeneratedImage(imageBytes, mediaType), mediaType }
    } catch (error) {
      lastError = error
    }
  }
  throw lastError instanceof Error ? lastError : new Error('Gemini image generation failed.')
}

export async function POST(request: Request) {
  const current = await getCurrentAccount()
  if (!current.authenticated || !current.account?.id) {
    return NextResponse.json({ error: 'Sign in before generating an image.' }, { status: 401 })
  }

  const body = await request.json().catch(() => null)
  const parsed = imageRequestSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Enter an image prompt under 5,000 characters.' }, { status: 400 })
  }

  const userId = current.account.id
  const membershipContext = await getMembershipContext(current.account, { includeUsage: false })
  const memberPlan = membershipContext.membership?.plan
  const { conversationId: requestedConversationId, prompt } = parsed.data
  if (!membershipContext.isAdmin && (!memberPlan?.allowImageGeneration || memberPlan.monthlyImageLimit === 0)) {
    return NextResponse.json({ error: getFeatureUpgradeMessage(memberPlan?.code ?? 'FREE', 'Image generation') }, { status: 403 })
  }
  if (requestedConversationId) {
    const [conversation] = await db
      .select({ id: chatConversations.id })
      .from(chatConversations)
      .where(and(eq(chatConversations.id, requestedConversationId), eq(chatConversations.userId, userId)))
      .limit(1)
    if (!conversation) return NextResponse.json({ error: 'This conversation is not available.' }, { status: 404 })
  }

  let imageUsageReserved = false
  let chatUsageReserved = false
  if (!membershipContext.isAdmin) {
    const planCode = memberPlan?.code ?? 'FREE'
    const imageLimit = memberPlan?.monthlyImageLimit ?? 0
    const imageReservation = await reserveMonthlyUsage(userId, 'image_generations', imageLimit)
    if (!imageReservation.allowed) {
      return NextResponse.json({ error: getUsageLimitMessage(planCode, 'image generations', imageLimit) }, { status: 429 })
    }
    imageUsageReserved = true
    const chatLimit = memberPlan?.monthlyChatLimit ?? 0
    const chatReservation = await reserveMonthlyUsage(userId, 'chat_messages', chatLimit)
    if (!chatReservation.allowed) {
      await releaseMonthlyUsage(userId, 'image_generations')
      return NextResponse.json({ error: getUsageLimitMessage(planCode, 'AI chat messages', chatLimit) }, { status: 429 })
    }
    chatUsageReserved = true
  }

  let uploadedImageUrl: string | undefined
  try {
    const releaseProviderSlot = await getAiProviderGate().acquire({ signal: request.signal, timeoutMs: getAiProviderQueueTimeoutMs() })
    if (!releaseProviderSlot) {
      const busy = new Error('Image generation is handling a lot of requests right now. Please try again in a moment.')
      busy.name = 'ProviderBusyError'
      throw busy
    }
    let generatedImage: Awaited<ReturnType<typeof generateProfessionalImage>>
    try {
      const deadline = Date.now() + 45_000
      try {
        generatedImage = await retryProviderOperation(() => generateProfessionalImage(prompt), {
          attempts: 2,
          baseDelayMs: 400,
          maxDelayMs: 1_500,
          deadline,
          signal: request.signal,
        })
      } catch (cloudflareError) {
        console.error('Cloudflare image generation failed, trying Google Gemini:', {
          message: cloudflareError instanceof Error ? cloudflareError.message.slice(0, 200) : 'Unknown error',
        })
        generatedImage = await retryProviderOperation(() => generateGeminiImage(prompt), {
          attempts: 2,
          baseDelayMs: 400,
          maxDelayMs: 1_500,
          deadline,
          signal: request.signal,
        })
      }
    } finally {
      releaseProviderSlot()
    }
    const { imageBytes, mediaType } = generatedImage
    const extension = mediaType === 'image/png' ? 'png' : mediaType === 'image/webp' ? 'webp' : 'jpg'
    const blob = await put(`ai-chat-images/${userId}/${crypto.randomUUID()}.${extension}`, imageBytes, {
      access: 'public',
      contentType: mediaType,
      addRandomSuffix: false,
    })
    uploadedImageUrl = blob.url
    const content = `![AI-generated image](${blob.url})`

    const saved = await db.transaction(async (transaction) => {
      let conversationId = requestedConversationId
      if (conversationId) {
        const [updated] = await transaction
          .update(chatConversations)
          .set({ updatedAt: new Date() })
          .where(and(eq(chatConversations.id, conversationId), eq(chatConversations.userId, userId)))
          .returning({ id: chatConversations.id })
        if (!updated) throw new Error('Conversation is no longer available.')
      } else {
        const [created] = await transaction
          .insert(chatConversations)
          .values({ userId: userId, title: prompt.slice(0, 90) })
          .returning({ id: chatConversations.id })
        if (!created) throw new Error('Conversation could not be created.')
        conversationId = created.id
      }

      const [savedUserMessage] = await transaction.insert(chatMessages).values({
        conversationId,
        userId,
        role: 'user',
        content: prompt,
      }).returning({ id: chatMessages.id })
      const assistantMessageId = crypto.randomUUID()
      await transaction.insert(chatMessages).values({
        id: assistantMessageId,
        conversationId,
        userId,
        role: 'assistant',
        content,
      })
      return { conversationId, userMessageId: savedUserMessage.id, messageId: assistantMessageId }
    })

    await Promise.allSettled([
      recordAgentActivity({
        userId,
        conversationId: saved.conversationId,
        messageId: saved.userMessageId,
        eventType: 'chat_prompt',
        summary: prompt,
        details: { generatedContent: 'image' },
      }),
      recordAgentActivity({
        userId,
        conversationId: saved.conversationId,
        messageId: saved.messageId,
        eventType: 'assistant_reply',
        summary: 'Generated an image in response to the prompt.',
        details: { generatedContent: 'image' },
      }),
      recordAgentActivity({
        userId,
        conversationId: saved.conversationId,
        messageId: saved.messageId,
        eventType: 'image_generated',
        summary: 'Generated an image.',
        details: { imageUrl: uploadedImageUrl },
      }),
    ])

    return NextResponse.json({ ...saved, content })
  } catch (error) {
    if (uploadedImageUrl) await del(uploadedImageUrl).catch(() => undefined)
    if (imageUsageReserved) await releaseMonthlyUsage(userId, 'image_generations').catch(() => undefined)
    if (chatUsageReserved) await releaseMonthlyUsage(userId, 'chat_messages').catch(() => undefined)
    console.error('Chat image generation failed:', {
      name: error instanceof Error ? error.name : 'UnknownError',
      message: error instanceof Error ? error.message : 'Unknown error',
    })
    const busy = error instanceof Error && error.name === 'ProviderBusyError'
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Image generation failed. Please try again.' },
      { status: busy ? 503 : 502, headers: { 'Retry-After': busy ? '3' : '2' } }
    )
  }
}
