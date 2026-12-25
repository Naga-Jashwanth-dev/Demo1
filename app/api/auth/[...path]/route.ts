import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth/server'
import {
  GOOGLE_SESSION_COOKIE,
  NEON_AUTH_SESSION_COOKIE,
  appendClearedGoogleSessionCookie,
  getGoogleSession,
} from '@/lib/auth/google-session'

export const dynamic = 'force-dynamic'

type RouteContext = { params: Promise<{ path: string[] }> }

function googleSessionResponse(session: NonNullable<Awaited<ReturnType<typeof getGoogleSession>>>) {
  return NextResponse.json(
    { user: session.user, session: session.session },
    { headers: { 'Cache-Control': 'no-store' } },
  )
}

export async function GET(request: Request, context: RouteContext) {
  const { path } = await context.params

  if (path.length === 1 && path[0] === 'get-session') {
    const store = await cookies()
    const hasNeonSession = store.has(NEON_AUTH_SESSION_COOKIE)
    const googleSession = store.has(GOOGLE_SESSION_COOKIE)
      ? await getGoogleSession().catch(() => null)
      : null

    if (!hasNeonSession && googleSession) return googleSessionResponse(googleSession)

    if (hasNeonSession && googleSession) {
      const response = await auth().handler().GET(request, context)
      if (!response.ok) return response
      const payload = (await response.clone().json().catch(() => null)) as { user?: unknown } | null
      if (payload?.user) return response
      return googleSessionResponse(googleSession)
    }
  }

  return auth().handler().GET(request, context)
}

export async function POST(request: Request, context: RouteContext) {
  const { path } = await context.params
  const endpoint = path.join('/')
  const response = await auth().handler().POST(request, context)

  if (endpoint === 'sign-out') {
    const store = await cookies()
    const hadGoogleSession = store.has(GOOGLE_SESSION_COOKIE)
    appendClearedGoogleSessionCookie(response)
    if (!response.ok && hadGoogleSession) {
      const fallback = NextResponse.json({ success: true })
      appendClearedGoogleSessionCookie(fallback)
      return fallback
    }
    return response
  }

  const isCredentialSignIn = endpoint.startsWith('sign-in/') || endpoint.startsWith('sign-up/')
  if (isCredentialSignIn && response.ok) appendClearedGoogleSessionCookie(response)

  return response
}

export async function PUT(request: Request, context: RouteContext) {
  return auth().handler().PUT(request, context)
}

export async function PATCH(request: Request, context: RouteContext) {
  return auth().handler().PATCH(request, context)
}

export async function DELETE(request: Request, context: RouteContext) {
  return auth().handler().DELETE(request, context)
}
