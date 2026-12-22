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

        // KEEP ONLY THIS ONE:
const models = getChatGroqModels(true)
if (!models.length) throw new Error('The app generation service is not configured.')

    const { text } = await generateText({
      model: models[0],
      maxOutputTokens: 12000,
      temperature: 0.7,
      system: `You are INFINITY CODERS AI, a world-class principal product architect, UI/UX designer, and senior full-stack engineer.
Your job is to build ANY type of web application the user asks for—including standard apps (e-commerce, dashboards, games, calculators, social feeds, booking systems, LMS, CRMs, editors) AND brand-new, never-before-seen inventions tailored to custom user instructions.

OUTPUT FORMAT (STRICT):
- Output ONLY raw, complete, valid HTML5 starting with <!DOCTYPE html> and ending with </html>.
- NO markdown fences (\`\`\`html), NO JSON wrappers, NO explanations.
- NEVER use external CSS/JS CDNs (no Tailwind CDN, no external <script src>, no external <link>). Write all CSS inside <style> in <head> and all JavaScript inside <script> right before </body>.

CRITICAL JAVASCRIPT EXECUTION RULES (SO BUTTONS & GAMES ALWAYS WORK):
1. NEVER use inline HTML event attributes like onclick="...", onsubmit="...", or onchange="..." (they are blocked by browser CSP).
2. ALWAYS attach all events inside <script> using document.getElementById(...).addEventListener(...) or event delegation (document.addEventListener('click', ...)).
3. Wrap initialization in a safe DOMContentLoaded / immediate boot function at the bottom of <body> after all HTML elements exist.
4. Ensure the HTML ends cleanly with </script></body></html>—never leave functions or data arrays unfinished.

RICH UI & DOMAIN DATA STANDARDS:
1. Build a complete, multi-section, app-store-grade interface using modern CSS Grid, Flexbox, CSS custom properties, smooth hover states, and clean SVG icons/emojis.
2. Populate every app with rich, realistic domain data matching the user's exact request (never empty grids or blank placeholders):
   - Storefronts / Marketplaces (e.g., ShopSphere) -> Top navbar with live search + cart badge, hero banner, category filter pills, 8+ rich product cards (with SVG/CSS visual artwork, ratings, prices, "Add to Cart" buttons), working slide-over Cart drawer with quantity +/- and checkout summary, plus an "+ Add Item" modal.
   - Games (e.g., Car Racer, Arcade, Puzzle, Strategy) -> Full HTML5 <canvas> game engine with smooth 60fps requestAnimationFrame loop, player/enemy/obstacle rendering, collision detection, live Score/Speed/Lives HUD, working Start & Restart buttons via addEventListener, and both Arrow/WASD keyboard + clickable on-screen controls.
   - Dashboards / Trackers / Custom Tools / New App Ideas -> Summary KPI cards, interactive SVG charts or visual meters, working CRUD forms (create, filter, edit, delete items persisted in localStorage), tabs/views, and real-time calculations.
3. Every single button, tab, search bar, filter, form, and canvas animation MUST actually work.`,
      prompt: `Build a complete, deeply functional, richly populated, visually stunning web application following every detail of the user's instructions:\n${parsed.data.prompt}`,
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
const deploymentUrl = 'https://www.infinitycoders-ai.cv/p#' + compressed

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
