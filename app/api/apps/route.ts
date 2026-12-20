import { and, desc, eq } from 'drizzle-orm'
import { generateText } from 'ai'
import LZString from 'lz-string'
import { NextResponse } from 'next/server'
import { z } from 'zod'
import { getChatGroqModels } from '@/lib/ai/groq'
import { getAuth } from '@/lib/auth/server'
import { db } from '@/lib/db'
import { appBuilderHistory } from '@/lib/db/schema'
import { isSameOriginRequest } from '@/lib/membership-billing'
import { getFeatureUpgradeMessage, getMembershipContext, getUsageLimitMessage, releaseMonthlyUsage, reserveMonthlyUsage, synchronizeGeneratedAppUsage } from '@/lib/membership'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 60

const promptSchema = z.object({
  prompt: z.string().trim().min(20).max(12_000),
  title: z.string().trim().max(100).optional(),
}).strict()

const appSpecSchema = z.object({
  appName: z.string().min(1).max(120),
  html: z.string().min(50),
})


export async function GET() {
  const sessionResult = await getAuth().getSession()
  const userId = sessionResult.data?.user?.id
  if (sessionResult.error || !userId) {
    return NextResponse.json({ error: 'Sign in to view your app history.' }, { status: 401 })
  }

  try {
    const records = await db.select({
      id: appBuilderHistory.id,
      title: appBuilderHistory.title,
      prompt: appBuilderHistory.prompt,
      deploymentUrl: appBuilderHistory.deploymentUrl,
      status: appBuilderHistory.status,
      createdAt: appBuilderHistory.createdAt,
    }).from(appBuilderHistory)
      .where(eq(appBuilderHistory.userId, userId))
      .orderBy(desc(appBuilderHistory.createdAt))
      .limit(100)

    return NextResponse.json({ apps: records })
  } catch (error) {
    console.error('App history could not be loaded:', error)
    return NextResponse.json({ error: 'Your app history could not be loaded.' }, { status: 500 })
  }
}

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: 'Request origin is not allowed.' }, { status: 403 })
  }

  const sessionResult = await getAuth().getSession()
  const user = sessionResult.data?.user
  if (sessionResult.error || !user?.id) {
    return NextResponse.json({ error: 'Sign in before building an app.' }, { status: 401 })
  }

  const parsed = promptSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json({ error: 'Enter an app description between 20 and 12,000 characters and a title under 100 characters.' }, { status: 400 })
  }

  let usageReserved = false
  try {
    const membershipContext = await getMembershipContext(user)
    if (!membershipContext.isAdmin) {
      const plan = membershipContext.membership.plan
      if (!plan.allowAppBuilder || plan.monthlyAppLimit <= 0) {
        return NextResponse.json({ error: getFeatureUpgradeMessage(plan.code, 'App Builder') }, { status: 403 })
      }
      await synchronizeGeneratedAppUsage(user.id)
      const reservation = await reserveMonthlyUsage(user.id, 'app_generations', plan.monthlyAppLimit)
      if (!reservation.allowed) {
        return NextResponse.json({ error: getUsageLimitMessage(plan.code, 'app builds', plan.monthlyAppLimit) }, { status: 429 })
      }
      usageReserved = true
    }

    const models = getChatGroqModels(membershipContext.isAdmin || membershipContext.membership.plan.allowAdvancedModels)
    if (!models.length) throw new Error('The app generation service is not configured.')

        const { text } = await generateText({
      model: models[0],
      maxOutputTokens: 8000,
      temperature: 0.75,
      system: `You are INFINITY CODERS AI, an elite UI/UX designer and full-stack frontend engineer.
Return ONLY a valid JSON object (no markdown fences, no commentary) with two keys: "appName" and "html".
Inside "html", write a complete, standalone, single-file HTML5 document (<!DOCTYPE html>...) with embedded <style> and <script> that builds the EXACT interactive web application requested by the user.

CRITICAL DESIGN & FUNCTIONALITY RULES:
1. NEVER use a generic e-commerce or identical dark SaaS template unless the user specifically asks for one.
2. Match the layout, color palette, typography, and UX to the user's exact request:
   - Games / Quizzes -> playable game canvas/board, live score, timer, levels, restart button, visual feedback.
   - Calculators / Converters / Tools -> real mathematical formulas, instant live inputs/sliders, history log, copy buttons.
   - Dashboards / Trackers -> interactive charts (using SVG or Canvas), filters, add/edit/delete data persisted in localStorage, light or dark editorial styling.
   - Portfolios / Landing Pages / Blogs -> custom hero sections, smooth navigation, interactive modals/galleries, distinct color themes (warm cream, crisp light, vibrant neo-brutalist, glassmorphism, etc.).
   - Storefronts / Booking Apps -> category filters, working cart/booking drawer, dynamic totals.
3. Every button, tab, form, filter, and interactive control MUST actually work with vanilla JavaScript—no dead buttons or "Coming soon" placeholders.
4. Make it 100% responsive on mobile and desktop with polished spacing and clean inline SVG icons.
5. Ensure valid JSON escaping inside the "html" string.`,
      prompt: `Build a unique, fully interactive web application for this user requirement:\n${parsed.data.prompt}`,
    })

    const start = text.indexOf('{')
    const end = text.lastIndexOf('}')
    const jsonText = start !== -1 && end !== -1 ? text.slice(start, end + 1) : text
    const spec = appSpecSchema.safeParse(JSON.parse(jsonText))
    if (!spec.success) throw new Error('The generated app did not match the expected format.')

    if (parsed.data.title) spec.data.appName = parsed.data.title
    const compressed = LZString.compressToEncodedURIComponent(JSON.stringify(spec.data))
    const deploymentUrl = `https://www.infinitycoders-ai.cv/p#${compressed}`
    const [saved] = await db.insert(appBuilderHistory).values({
      userId: user.id,
      title: spec.data.appName,
      prompt: parsed.data.prompt,
      deploymentUrl,
      status: 'ready',
    }).returning({
      id: appBuilderHistory.id,
      title: appBuilderHistory.title,
      prompt: appBuilderHistory.prompt,
      deploymentUrl: appBuilderHistory.deploymentUrl,
      status: appBuilderHistory.status,
      createdAt: appBuilderHistory.createdAt,
    })

    usageReserved = false
    return NextResponse.json({ app: saved }, { status: 201 })
  } catch (error) {
    if (usageReserved) {
      await releaseMonthlyUsage(user.id, 'app_generations').catch((releaseError) => {
        console.error('App usage could not be released after failure:', {
          name: releaseError instanceof Error ? releaseError.name : 'UnknownError',
        })
      })
    }
    console.error('App generation failed:', {
      name: error instanceof Error ? error.name : 'UnknownError',
      message: error instanceof Error ? error.message : 'Unknown error',
    })
    return NextResponse.json({ error: 'The app could not be built right now. Please try again.' }, { status: 500 })
  }
}
