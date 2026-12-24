import { NextResponse } from 'next/server'
import { z } from 'zod'
import { getAuth } from '@/lib/auth/server'
import { isSameOriginRequest } from '@/lib/membership-billing'
import { getPortfolioById } from '@/lib/portfolio-edit-access'
import { toEditablePortfolio } from '@/lib/portfolio-edit'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

type RouteContext = { params: Promise<{ id: string }> }

const credentialsSchema = z.object({
  username: z.string().trim().min(1).max(254),
  password: z.string().min(1).max(200),
}).strict()

const attemptWindowMs = 10 * 60 * 1000
const maxFailedAttempts = 8

type AttemptState = { failures: number; resetAt: number }
const globalForAttempts = globalThis as typeof globalThis & { portfolioEditAttempts?: Map<string, AttemptState> }
const attempts = globalForAttempts.portfolioEditAttempts ?? (globalForAttempts.portfolioEditAttempts = new Map<string, AttemptState>())

function getAttemptKey(request: Request, portfolioId: string) {
  const forwarded = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
  const clientIp = forwarded || request.headers.get('x-real-ip')?.trim() || 'unknown'
  return `${clientIp}:${portfolioId}`
}

function isAttemptLimited(key: string, now = Date.now()) {
  const state = attempts.get(key)
  if (!state) return false
  if (state.resetAt <= now) {
    attempts.delete(key)
    return false
  }
  return state.failures >= maxFailedAttempts
}

function recordFailedAttempt(key: string, now = Date.now()) {
  const current = attempts.get(key)
  const state = current && current.resetAt > now ? current : { failures: 0, resetAt: now + attemptWindowMs }
  state.failures += 1
  attempts.set(key, state)
  if (attempts.size > 5000) {
    for (const [entryKey, entry] of attempts) {
      if (entry.resetAt <= now) attempts.delete(entryKey)
    }
  }
}

function extractSignedInUserId(data: unknown) {
  if (!data || typeof data !== 'object') return undefined
  const record = data as Record<string, unknown>
  const user = record.user as { id?: unknown } | undefined
  if (typeof user?.id === 'string' && user.id) return user.id
  const session = record.session as { user?: { id?: unknown } } | undefined
  if (typeof session?.user?.id === 'string' && session.user.id) return session.user.id
  return undefined
}

export async function POST(request: Request, { params }: RouteContext) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: 'This sign-in request was not accepted.' }, { status: 403 })
  }

  const { id } = await params
  let portfolio
  try {
    portfolio = await getPortfolioById(id)
  } catch {
    return NextResponse.json({ error: 'This portfolio could not be loaded right now.' }, { status: 500 })
  }
  if (!portfolio) {
    return NextResponse.json({ error: 'Portfolio not found.' }, { status: 404 })
  }
  if (!portfolio.ownerUserId) {
    return NextResponse.json({ error: 'This portfolio is not linked to an account that can edit it.' }, { status: 403 })
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Enter your username and password.' }, { status: 400 })
  }

  const parsed = credentialsSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Enter your username and password.' }, { status: 400 })
  }

  const email = parsed.data.username.toLowerCase()
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: 'Use the email address you log in with as your username.' }, { status: 401 })
  }

  const attemptKey = getAttemptKey(request, portfolio.id)
  if (isAttemptLimited(attemptKey)) {
    return NextResponse.json({ error: 'Too many attempts. Wait a few minutes before trying again.' }, { status: 429 })
  }

  try {
    const result = await getAuth().signIn.email({ email, password: parsed.data.password })
    if (result.error || !result.data) {
      recordFailedAttempt(attemptKey)
      const status = result.error?.status ?? 401
      if (status >= 500) {
        return NextResponse.json({ error: 'Sign-in is temporarily unavailable. Please try again shortly.' }, { status: 503 })
      }
      if (status === 429) {
        return NextResponse.json({ error: 'Too many attempts. Wait a few minutes before trying again.' }, { status: 429 })
      }
      return NextResponse.json({ error: 'Incorrect username or password. Use the account login details that created this portfolio.' }, { status: 401 })
    }

    const signedInUserId = extractSignedInUserId(result.data)
    if (!signedInUserId) {
      return NextResponse.json({ error: 'We could not verify that account. Please try again.' }, { status: 502 })
    }
    if (signedInUserId !== portfolio.ownerUserId) {
      return NextResponse.json({ error: 'Those login details belong to a different account. Use the account that created this portfolio.' }, { status: 403 })
    }

    attempts.delete(attemptKey)
    return NextResponse.json({ ok: true, portfolio: toEditablePortfolio(portfolio) })
  } catch (error) {
    console.error('Portfolio edit sign-in failed:', {
      name: error instanceof Error ? error.name : 'UnknownError',
    })
    return NextResponse.json({ error: 'Sign-in is temporarily unavailable. Please try again shortly.' }, { status: 503 })
  }
}
