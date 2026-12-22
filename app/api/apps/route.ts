import { desc, eq } from 'drizzle-orm'
import { generateText } from 'ai'
import LZString from 'lz-string'
import { NextResponse } from 'next/server'
import { z } from 'zod'
import { getChatGroqModels } from '@/lib/ai/groq'
import { getAuth } from '@/lib/auth/server'
import { db } from '@/lib/db'
import { appBuilderHistory } from '@/lib/db/schema'
import { isSameOriginRequest } from '@/lib/membership-billing'
import {
  getFeatureUpgradeMessage,
  getMembershipContext,
  getUsageLimitMessage,
  releaseMonthlyUsage,
  reserveMonthlyUsage,
  synchronizeGeneratedAppUsage,
} from '@/lib/membership'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 60

const promptSchema = z.object({
  prompt: z.string().trim().min(20).max(12_000),
  title: z.string().trim().max(100).optional(),
}).strict()

const BASE_POLISH_CSS = `
<style id="ic-base-polish">
  *, *::before, *::after { box-sizing: border-box; }
  body {
    margin: 0;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Inter, sans-serif;
    -webkit-font-smoothing: antialiased;
    line-height: 1.5;
  }
  button {
    cursor: pointer;
    font-family: inherit;
    transition: transform 0.12s ease, opacity 0.15s ease, background-color 0.15s ease;
  }
  button:active { transform: scale(0.97); }
  input, select, textarea { font-family: inherit; }
</style>
`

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
    return NextResponse.json(
      { error: 'Enter an app description between 20 and 12,000 characters and a title under 100 characters.' },
      { status: 400 }
    )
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
        return NextResponse.json(
          { error: getUsageLimitMessage(plan.code, 'app builds', plan.monthlyAppLimit) },
          { status: 429 }
        )
      }
      usageReserved = true
    }

    const models = getChatGroqModels(membershipContext.isAdmin || membershipContext.membership.plan.allowAdvancedModels)
    if (!models.length) throw new Error('The app generation service is not configured.')

    const { text } = await generateText({
      model: models[0],
      maxOutputTokens: 8000,
      temperature: 0.65,
      system: `You are INFINITY CODERS AI, an elite UI/UX product designer and senior frontend engineer.
Output ONLY raw, complete, self-contained HTML5 starting directly with <!DOCTYPE html> and ending with </html>.

STRICT TECHNICAL & STYLING RULES (CRITICAL):
1. NEVER use external CSS frameworks or CDN scripts (NO Tailwind classes, NO external <script src="...">, NO external <link> stylesheets). Every single style MUST be written inside an embedded <style>...</style> tag in <head>.
2. DO NOT wrap output in JSON or markdown fences (\`\`\`html). Write real newlines and standard HTML quotes.
3. Build a modern, commercially polished, app-store-grade interface using CSS Grid, Flexbox, CSS variables, border-radius (12px–24px), layered box-shadows, smooth hover transitions, and refined color palettes:
   - Calculators / Utilities -> Sleek modern glass/dark card centered on viewport (max-width: 400px, min-height: 100vh flex center), large right-aligned digital display with live expression history, 4-column CSS Grid keypad with distinct colors for digits (#1e293b), operators (#3b82f6), and equals/clear, plus full physical keyboard support.
   - Games (Car Racer, Snake, Arcade, Puzzle) -> Full-viewport dark studio arena, crisp HTML5 <canvas> with smooth 60fps animation, glowing neon/modern sprites, top HUD bar (Score, Speed/Level, Best Score), Start/Game-Over glass overlay card, and both keyboard (Arrow/WASD) + clickable touch buttons.
   - Dashboards / Trackers / Planners / Stores -> Responsive sidebar or top navbar, summary stat cards, interactive filters/search, modal or inline add/edit forms, localStorage persistence, and realistic sample data.
4. Every single button, input, tab, and keyboard shortcut MUST be 100% functional in vanilla JavaScript inside <script> before </body>.`,
      prompt: `Build a complete, modern, visually polished, user-friendly interactive web application for:\n${parsed.data.prompt}`,
    })

    let cleanHtml = text
      .replace(/^```html\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/```\s*$/i, '')
      .trim()

    if (cleanHtml.startsWith('{')) {
      try {
        const parsedJson = JSON.parse(cleanHtml) as { html?: string; code?: string }
        if (typeof parsedJson.html === 'string') cleanHtml = parsedJson.html
        else if (typeof parsedJson.code === 'string') cleanHtml = parsedJson.code
      } catch {
        // Ignore malformed JSON wrapper
      }
    }

    if (cleanHtml.includes('\\n') && !cleanHtml.includes('\n<!DOCTYPE')) {
      cleanHtml = cleanHtml
        .replace(/\\n/g, '\n')
        .replace(/\\t/g, '\t')
        .replace(/\\"/g, '"')
    }

    if (!cleanHtml.includes('<')) {
      throw new Error('The generated app did not contain valid HTML.')
    }

    // Inject base reset & polish CSS inside <head> (or prepend) so styling never breaks
    if (cleanHtml.includes('</head>')) {
      cleanHtml = cleanHtml.replace('</head>', `${BASE_POLISH_CSS}\n</head>`)
    } else {
      cleanHtml = `${BASE_POLISH_CSS}\n${cleanHtml}`
    }

    const appTitle = parsed.data.title || parsed.data.prompt.slice(0, 60).trim()
    const compressed = LZString.compressToEncodedURIComponent(cleanHtml)
    // Fixed:
const deploymentUrl = `https://infinitycoders-ai.cv{compressed}`

    const [saved] = await db.insert(appBuilderHistory).values({
      userId: user.id,
      title: appTitle,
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
