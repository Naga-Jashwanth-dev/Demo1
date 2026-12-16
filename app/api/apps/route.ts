import { desc, eq } from 'drizzle-orm'
import { NextResponse } from 'next/server'
import { z } from 'zod'
import { v0 } from 'v0'
import { getCurrentAccount } from '@/lib/auth/admin'
import { db } from '@/lib/db'
import { generatedApps } from '@/lib/db/schema'
import { APP_BUILDER_SYSTEM_PROMPT, buildAppGenerationMessage, getAppGenerationConfigurationError } from '@/lib/app-builder-generation'
import { isSameOriginRequest } from '@/lib/membership-billing'
import { getFeatureUpgradeMessage, getMembershipContext, getUsageLimitMessage, releaseMonthlyUsage, reserveMonthlyUsage, synchronizeGeneratedAppUsage } from '@/lib/membership'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const createSchema = z.object({
  prompt: z.string().trim().min(20).max(12000),
  title: z.string().trim().max(100).optional(),
}).strict()

function serializeApp(app: typeof generatedApps.$inferSelect) {
  return {
    id: app.id,
    title: app.title,
    prompt: app.prompt,
    deploymentUrl: app.deploymentUrl,
    status: app.status as 'generating' | 'deploying' | 'ready' | 'failed',
    createdAt: app.createdAt.toISOString(),
  }
}

export async function GET() {
  const current = await getCurrentAccount()
  if (!current.authenticated || !current.account?.id) {
    return NextResponse.json({ error: 'Sign in to view your app history.' }, { status: 401 })
  }

  try {
    const apps = await db.select().from(generatedApps)
      .where(eq(generatedApps.userId, current.account.id))
      .orderBy(desc(generatedApps.createdAt))
      .limit(100)
    return NextResponse.json({ apps: apps.map(serializeApp) }, { headers: { 'Cache-Control': 'private, no-store' } })
  } catch (error) {
    console.error('Generated app history could not be loaded:', error)
    return NextResponse.json({ error: 'Your app history could not be loaded. Please try again.' }, { status: 500 })
  }
}

export async function POST(request: Request) {
  const current = await getCurrentAccount()
  if (!current.authenticated || !current.account?.id) {
    return NextResponse.json({ error: 'Sign in before building an app.' }, { status: 401 })
  }
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: 'Request origin is not allowed.' }, { status: 403 })

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Enter an app description and try again.' }, { status: 400 })
  }
  const parsed = createSchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: 'Describe the app in 20 to 12,000 characters, and use a project name under 100 characters.' }, { status: 400 })

  const configurationError = getAppGenerationConfigurationError(process.env)
  if (configurationError) return NextResponse.json({ error: configurationError }, { status: 503 })

  let usageReserved = false
  let createdChatId: string | null = null
  try {
    const membershipContext = await getMembershipContext(current.account)
    const plan = membershipContext.membership?.plan
    if (!membershipContext.isAdmin) {
      if (!plan?.allowAppBuilder || plan.monthlyAppLimit <= 0) {
        return NextResponse.json({ error: getFeatureUpgradeMessage(plan?.code ?? 'FREE', 'App Builder') }, { status: 403 })
      }
      await synchronizeGeneratedAppUsage(current.account.id)
      const reservation = await reserveMonthlyUsage(current.account.id, 'app_generations', plan.monthlyAppLimit)
      if (!reservation.allowed) {
        return NextResponse.json({ error: getUsageLimitMessage(plan.code, 'app builds', plan.monthlyAppLimit) }, { status: 429 })
      }
      usageReserved = true
    }

    const title = parsed.data.title || parsed.data.prompt.slice(0, 60).trim()
    const result = await v0.chats.createAsync({
      message: buildAppGenerationMessage(parsed.data.prompt),
      title,
      systemPrompt: APP_BUILDER_SYSTEM_PROMPT,
      modelConfiguration: { modelId: 'v0-max-fast', imageGenerations: false },
      privacy: 'unlisted',
    })
    if (result.error) throw result.error
    createdChatId = result.data.chatId

    const [app] = await db.insert(generatedApps).values({
      userId: current.account.id,
      title,
      prompt: parsed.data.prompt,
      v0ChatId: result.data.chatId,
      v0MessageId: result.data.messageId,
      status: 'generating',
    }).returning()

    return NextResponse.json({ app: serializeApp(app) }, { status: 201, headers: { 'Cache-Control': 'private, no-store' } })
  } catch (error) {
    if (createdChatId) {
      await v0.chats.delete({ chatId: createdChatId }).catch(() => undefined)
    }
    if (usageReserved) await releaseMonthlyUsage(current.account.id, 'app_generations').catch(() => undefined)
    console.error('App generation could not be started:', error)
    return NextResponse.json({ error: 'The app build could not be started. Please try again.' }, { status: 502 })
  }
}
