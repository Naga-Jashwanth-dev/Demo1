import { del, put } from '@vercel/blob'
import { generateImage } from 'ai'
import { Buffer } from 'node:buffer'
import { and, eq } from 'drizzle-orm'
import { NextResponse } from 'next/server'
import { z } from 'zod'
import { getCurrentAccount } from '@/lib/auth/admin'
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
  const membershipContext = await getMembershipContext(current.account)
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

  if (!membershipContext.isAdmin) {
    const planCode = memberPlan?.code ?? 'FREE'
    const imageLimit = memberPlan?.monthlyImageLimit ?? 0
    const imageReservation = await reserveMonthlyUsage(userId, 'image_generations', imageLimit)
    if (!imageReservation.allowed) {
      return NextResponse.json({ error: getUsageLimitMessage(planCode, 'image generations', imageLimit) }, { status: 429 })
    }
    const chatLimit = memberPlan?.monthlyChatLimit ?? 0
    const chatReservation = await reserveMonthlyUsage(userId, 'chat_messages', chatLimit)
    if (!chatReservation.allowed) {
      await releaseMonthlyUsage(userId, 'image_generations')
      return NextResponse.json({ error: getUsageLimitMessage(planCode, 'AI chat messages', chatLimit) }, { status: 429 })
    }
  }

  let uploadedImageUrl: string | undefined
  try {
    const { image } = await generateImage({
      model: 'openai/gpt-image-2.5-sunburst',
      prompt: `Create a polished, professional image that closely follows this creative brief. Make the composition intentional, the lighting and materials convincing, and the details crisp. Avoid adding captions, watermarks, or unrelated elements unless the brief asks for them.\n\nCreative brief: ${prompt}`,
      size: '1024x1024',
      abortSignal: AbortSignal.timeout(50_000),
    })

    const mediaType = image.mediaType
    if (mediaType !== 'image/png' && mediaType !== 'image/jpeg') {
      throw new Error('The image model returned an unsupported image format.')
    }
    const imageBytes = Buffer.from(image.uint8Array)
    const isPng = mediaType === 'image/png'
    const isValidImage = isPng
      ? imageBytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
      : imageBytes[0] === 0xff && imageBytes[1] === 0xd8
    if (!imageBytes.length || imageBytes.byteLength > 10 * 1024 * 1024 || !isValidImage) {
      throw new Error('The image model returned an empty, oversized, or invalid image.')
    }
    const extension = isPng ? 'png' : 'jpg'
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

    await Promise.all([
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
    console.error('Chat image generation failed:', {
      name: error instanceof Error ? error.name : 'UnknownError',
      message: error instanceof Error ? error.message : 'Unknown error',
    })
    return NextResponse.json({ error: 'Image generation failed. Please try again.' }, { status: 502 })
  }
}
