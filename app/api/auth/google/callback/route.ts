import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'
import { ADMIN_EMAIL } from '@/lib/auth/admin-policy'
import { resolveGoogleAccount } from '@/lib/auth/google-account'
import {
  GOOGLE_OAUTH_STATE_COOKIE,
  decodeGoogleOAuthStateCookie,
  googleOAuthStatesMatch,
} from '@/lib/auth/google-oauth-state'
import {
  exchangeGoogleAuthorizationCode,
  fetchGoogleProfile,
  getGoogleOAuthConfig,
  getRequestOrigin,
} from '@/lib/auth/google-oauth'
import {
  appendClearedGoogleSessionCookie,
  appendClearedNeonAuthCookies,
  appendGoogleSessionCookie,
  getAuthCookieSameSite,
} from '@/lib/auth/google-session'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

function clearStateCookie(response: NextResponse, origin: string) {
  response.cookies.set(GOOGLE_OAUTH_STATE_COOKIE, '', {
    httpOnly: true,
    secure: true,
    sameSite: getAuthCookieSameSite(),
    path: '/api/auth/google',
    maxAge: 0,
  })
  return response
}

function redirectToLogin(origin: string, reason: string) {
  const target = new URL('/login', origin)
  target.searchParams.set('error', reason)
  return clearStateCookie(NextResponse.redirect(target), origin)
}

export async function GET(request: Request) {
  const origin = getRequestOrigin(request)
  const config = getGoogleOAuthConfig()
  if (!config) return redirectToLogin(origin, 'google-config')

  const url = new URL(request.url)
  const store = await cookies()
  const oauthState = decodeGoogleOAuthStateCookie(store.get(GOOGLE_OAUTH_STATE_COOKIE)?.value)
  const code = url.searchParams.get('code')

  if (url.searchParams.get('error')) return redirectToLogin(origin, 'google')
  if (!oauthState || !googleOAuthStatesMatch(oauthState.state, url.searchParams.get('state'))) {
    return redirectToLogin(origin, 'google')
  }
  if (!code) return redirectToLogin(origin, 'google')

  const exchange = await exchangeGoogleAuthorizationCode({
    config,
    code,
    codeVerifier: oauthState.codeVerifier,
    redirectUri: oauthState.redirectUri,
  })
  if ('error' in exchange) {
    return redirectToLogin(origin, exchange.error === 'invalid_client' ? 'google-config' : 'google')
  }

  const profile = await fetchGoogleProfile(exchange.accessToken)
  if (!profile) return redirectToLogin(origin, 'google-email')

  if (profile.email === ADMIN_EMAIL) return redirectToLogin(origin, 'admin-account')

  let account: Awaited<ReturnType<typeof resolveGoogleAccount>>
  try {
    account = await resolveGoogleAccount(profile)
  } catch (error) {
    console.error('Google account could not be resolved:', {
      message: error instanceof Error ? error.message : 'Unknown error',
    })
    return redirectToLogin(origin, 'google')
  }
  if (account.status === 'blocked') return redirectToLogin(origin, 'google-blocked')

  const destination = new URL(oauthState.next, origin)
  const response = NextResponse.redirect(destination.origin === origin ? destination : new URL('/', origin))
  clearStateCookie(response, origin)
  appendClearedNeonAuthCookies(response)
  appendClearedGoogleSessionCookie(response)
  appendGoogleSessionCookie(response, account.userId, account.email)
  return response
}
