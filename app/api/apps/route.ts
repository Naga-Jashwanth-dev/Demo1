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
  appName: z.string().trim().min(1).max(100),
  heroBadge: z.string().max(100).optional(),
  heroTitle: z.string().max(180).optional(),
  heroSubtitle: z.string().max(500).optional(),
  heroImageKey: z.string().max(40).optional(),
  actionLabel: z.string().max(40).optional(),
  items: z.array(z.object({
    id: z.union([z.string(), z.number()]).transform(String),
    title: z.string().trim().min(1).max(140),
    category: z.string().trim().max(80),
    price: z.number().finite().min(0).max(1_000_000),
    rating: z.string().max(20).optional(),
    badge: z.string().max(40).optional(),
    imageKey: z.string().max(40).optional(),
    description: z.string().trim().max(500),
  }).passthrough()).min(1).max(40),
}).passthrough()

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
      maxOutputTokens: 3000,
      temperature: 0.6,
      system: `You are INFINITY CODERS AI. Return ONLY a valid JSON object (no markdown fences) describing a rich application tailored to the user's prompt.
      Allowed imageKey values: "headphones", "laptop", "phone", "watch", "shoes", "fashion", "home", "food", "fitness", "books".
      JSON schema:
      {
        "appName": "string",
        "heroBadge": "string",
        "heroTitle": "string",
        "heroSubtitle": "string",
        "heroImageKey": "one of the allowed imageKey values",
        "actionLabel": "Cart or Saved or Bookings",
        "items": [{ "id": "1", "title": "string", "category": "string", "price": 99.99, "rating": "4.8", "badge": "New", "imageKey": "matching allowed imageKey", "description": "1-sentence description" }]
      }
      Generate 8 rich items matching the user's prompt.`,
      prompt: `Generate the complete JSON specification for: ${parsed.data.prompt}`,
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
