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
      temperature: 0.65,
      system: `You are INFINITY CODERS AI, a principal product designer and senior frontend engineer.
Output ONLY raw, valid HTML5 starting directly with <!DOCTYPE html> and ending with </html>.
CRITICAL FORMATTING RULES:
- DO NOT wrap the output in JSON (no {"html": ...}).
- DO NOT output markdown code fences (\`\`\`html).
- DO NOT output literal \\n or \\" escape sequences—write real newlines and real HTML quotes.

DESIGN & INTERACTIVITY STANDARDS (MANDATORY FOR EVERY APP):
1. Include <script src="https://tailwindcss.com"></script> and Google Font 'Inter' in <head> so every element has crisp modern typography, spacing, shadows, and rounded corners.
2. Center the main app cleanly in a responsive container with rich visual hierarchy, polished cards, hover transitions, and high-contrast colors tailored to the app's topic:
   - Games (e.g. Car Racer, Snake, Arcade) -> Styled dark game arena, crisp HTML5 <canvas> with smooth 60fps requestAnimationFrame loop, keyboard (Arrow keys / WASD) + on-screen touch controls, live HUD (Score, Speed/Level, Best Score), Start/Restart overlay modal, and visual particle/road effects.
   - Calculators / Converters -> Sleek physical device or modern glass card UI, large digital display with expression history, color-coded operator/action buttons, keyboard support, and clear grid alignment.
   - Dashboards / Trackers / Stores -> Clean header, interactive filters, working forms/modals, live state updates saved in localStorage, and realistic domain data.
3. Every single button, key, slider, and game control MUST work completely in vanilla JavaScript inside a <script> tag before </body>.`,
      prompt: `Build a complete, visually stunning, user-friendly interactive web application for:\n${parsed.data.prompt}`,
    })

    // 1. Strip markdown fences if present
    let cleanHtml = text
      .replace(/^```html\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/```\s*$/i, '')
      .trim()

    // 2. If the model still returned JSON like {"html": "..."}, extract the html field properly
    if (cleanHtml.startsWith('{')) {
      try {
        const parsedJson = JSON.parse(cleanHtml) as { html?: string; code?: string }
        if (typeof parsedJson.html === 'string') cleanHtml = parsedJson.html
        else if (typeof parsedJson.code === 'string') cleanHtml = parsedJson.code
      } catch {
        // Fallback if malformed JSON wrapper
      }
    }

    // 3. Fix literal escaped \n, \t, and \" if they leaked into the raw string
    if (cleanHtml.includes('\\n') && !cleanHtml.includes('\n<!DOCTYPE')) {
      cleanHtml = cleanHtml
        .replace(/\\n/g, '\n')
        .replace(/\\t/g, '\t')
        .replace(/\\"/g, '"')
    }

    if (!cleanHtml.includes('<')) {
      throw new Error('The generated app did not contain valid HTML.')
    }

    const appTitle = parsed.data.title || parsed.data.prompt.slice(0, 60).trim()
    const compressed = LZString.compressToEncodedURIComponent(cleanHtml)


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
