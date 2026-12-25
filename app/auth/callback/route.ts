import { NextResponse } from 'next/server'
import { canAccessAdmin } from '@/lib/auth/admin-policy'
import { getAuth } from '@/lib/auth/server'

export const dynamic = 'force-dynamic'

const NEON_AUTH_COOKIE_NAMES = [
  '__Secure-neon-auth.session_token',
  '__Secure-neon-auth.local.session_data',
  '__Secure-neon-auth.session_challenge',
  '__Secure-neon-auth.session_challange',
] as const

type SessionUser = {
  email?: string | null
  emailVerified?: boolean | null
  role?: string | string[] | null
}

type SessionPayload = { user?: SessionUser | null } | null

function clearAuthCookies(response: NextResponse) {
  for (const name of NEON_AUTH_COOKIE_NAMES) {
    response.cookies.set(name, '', {
      maxAge: 0,
      path: '/',
      httpOnly: true,
      secure: true,
      sameSite: 'lax',
    })
  }
}

function redirectToLogin(origin: string, reason: 'google' | 'admin-account') {
  const target = new URL('/login', origin)
  target.searchParams.set('error', reason)
  return NextResponse.redirect(target)
}

async function exchangeOAuthVerifier(request: Request, search: string) {
  const exchangeUrl = new URL('/api/auth/get-session', request.url)
  exchangeUrl.search = search

  const exchangeRequest = new Request(exchangeUrl, { method: 'GET', headers: request.headers })
  const { GET } = getAuth().handler()
  const exchangeResponse = await GET(exchangeRequest, {
    params: Promise.resolve({ path: ['get-session'] }),
  })

  if (!exchangeResponse.ok) return null

  const payload = (await exchangeResponse.json().catch(() => null)) as SessionPayload
  return {
    user: payload?.user ?? null,
    cookies: exchangeResponse.headers.getSetCookie(),
  }
}

export async function GET(request: Request) {
  const url = new URL(request.url)
  const verifier = url.searchParams.get('neon_auth_session_verifier')
  const oauthError = url.searchParams.get('error')

  if (oauthError) {
    return redirectToLogin(url.origin, 'google')
  }

  if (verifier) {
    try {
      const exchange = await exchangeOAuthVerifier(request, url.search)

      if (!exchange?.user) {
        const response = redirectToLogin(url.origin, 'google')
        clearAuthCookies(response)
        return response
      }

      if (canAccessAdmin(exchange.user)) {
        const response = redirectToLogin(url.origin, 'admin-account')
        clearAuthCookies(response)
        return response
      }

      const response = NextResponse.redirect(new URL('/', url.origin))
      for (const cookie of exchange.cookies) {
        response.headers.append('set-cookie', cookie)
      }
      return response
    } catch (error) {
      console.error('Google sign-in could not be completed:', error)
      const response = redirectToLogin(url.origin, 'google')
      clearAuthCookies(response)
      return response
    }
  }

  try {
    const auth = getAuth()
    const session = await auth.getSession()
    if (canAccessAdmin(session.data?.user)) {
      await auth.signOut().catch(() => null)
      const response = redirectToLogin(url.origin, 'admin-account')
      clearAuthCookies(response)
      return response
    }
  } catch (error) {
    console.error('Session check failed after sign-in:', error)
  }

  return NextResponse.redirect(new URL('/', url.origin))
}
