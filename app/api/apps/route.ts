import { and, desc, eq, inArray } from 'drizzle-orm'
import { NextResponse } from 'next/server'
import { z } from 'zod'
import { getCurrentAccount } from '@/lib/auth/admin'
import { isSameOriginRequest } from '@/lib/membership-billing'
import { getFeatureUpgradeMessage, getMembershipContext, getUsageLimitMessage, releaseMonthlyUsage, reserveMonthlyUsage, synchronizeGeneratedAppUsage } from '@/lib/membership'
import { db } from '@/lib/db'
import { generatedApps } from '@/lib/db/schema'
import { v0 } from 'v0'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const createAppSchema = z.object({
  prompt: z.string().trim().min(20, 'Describe the website, app, or agent you want to build.').max(12000),
  title: z.string().trim().max(100).optional(),
}).strict()

export async function GET() {
  const current = await getCurrentAccount()
  const userId = current.account?.id
  if (!current.authenticated || !userId) {
    return NextResponse.json({ error: 'Sign in to view your generated apps.' }, { status: 401 })
  }

  try {
    const apps = await db.select({
      id: generatedApps.id,
      title: generatedApps.title,
      prompt: generatedApps.prompt,
      deploymentUrl: generatedApps.deploymentUrl,
      status: generatedApps.status,
      createdAt: generatedApps.createdAt,
    }).from(generatedApps)
      .where(eq(generatedApps.userId, userId))
      .orderBy(desc(generatedApps.createdAt))
      .limit(30)
    return NextResponse.json({ apps })
  } catch (error) {
    console.error('Generated apps could not be loaded:', error)
    return NextResponse.json({ error: 'Your generated apps could not be loaded.' }, { status: 500 })
  }
}

export async function POST(request: Request) {
  const current = await getCurrentAccount()
  const userId = current.account?.id
  if (!current.authenticated || !userId || !current.account) {
    return NextResponse.json({ error: 'Sign in before creating an app.' }, { status: 401 })
  }
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: 'Request origin is not allowed.' }, { status: 403 })
  }

  const vercelToken = process.env.VERCEL_PERSONAL_ACCESS_TOKEN?.trim() || process.env.VERCEL_TOKEN?.trim()
  if (!process.env.V0_API_KEY?.trim() || !vercelToken) {
    return NextResponse.json({ error: 'App generation is not configured yet. Ask the administrator to check the v0 and Vercel connections.' }, { status: 503 })
  }

  const parsed = createAppSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? 'Enter a valid app description.' }, { status: 400 })
  }

  let usageReserved = false
  let generationStarted = false
  try {
    const pending = await db.select({ id: generatedApps.id }).from(generatedApps)
      .where(and(eq(generatedApps.userId, userId), inArray(generatedApps.status, ['generating', 'deploying'])))
      .limit(1)
    if (pending.length) {
      return NextResponse.json({ error: 'Finish or wait for your current app build before starting another.' }, { status: 409 })
    }

    const membership = await getMembershipContext(current.account)
    if (!membership.isAdmin) {
      const plan = membership.membership.plan
      if (!plan.allowAppBuilder || plan.monthlyAppLimit <= 0) {
        return NextResponse.json({ error: getFeatureUpgradeMessage(plan.code, 'App Builder') }, { status: 403 })
      }
      await synchronizeGeneratedAppUsage(userId)
      const reservation = await reserveMonthlyUsage(userId, 'app_generations', plan.monthlyAppLimit)
      if (!reservation.allowed) {
        return NextResponse.json({ error: getUsageLimitMessage(plan.code, 'app builds', plan.monthlyAppLimit) }, { status: 429 })
      }
      usageReserved = true
    }

    const title = parsed.data.title || parsed.data.prompt.split(/[.!?\n]/, 1)[0]?.slice(0, 90) || 'New app'
    const result = await v0.chats.createAsync({
      message: `You are INFINITY CODERS AI's APP BUILDER AGENT, an expert in all app and web development. Bring expert full-stack judgment to architecture, frontend and backend implementation, data, APIs, security, accessibility, responsive design, and deployment. Build a complete, professional, production-ready, accessible, and visually polished website or application that follows the user's request. User request: ${parsed.data.prompt}`,
      title,
      privacy: 'unlisted',
    })
    if (result.error) throw result.error
    const generation = result.data
    generationStarted = true

    const [app] = await db.insert(generatedApps).values({
      userId,
      title,
      prompt: parsed.data.prompt,
      v0ChatId: generation.chatId,
      v0MessageId: generation.messageId,
      status: 'generating',
    }).returning({
      id: generatedApps.id,
      title: generatedApps.title,
      prompt: generatedApps.prompt,
      deploymentUrl: generatedApps.deploymentUrl,
      status: generatedApps.status,
      createdAt: generatedApps.createdAt,
    })

    return NextResponse.json({ app }, { status: 202 })
  } catch (error) {
    if (usageReserved && !generationStarted) await releaseMonthlyUsage(userId, 'app_generations').catch(() => undefined)
    console.error('App generation could not be started:', error)
    return NextResponse.json({ error: 'The app build could not be started. Please try again.' }, { status: 502 })
  }
}
