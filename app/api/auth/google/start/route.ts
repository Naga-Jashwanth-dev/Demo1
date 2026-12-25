import { NextResponse } from 'next/server'
import {
  GOOGLE_OAUTH_STATE_COOKIE,
  GOOGLE_OAUTH_STATE_TTL_SECONDS,
} from '@/lib/auth/google-oauth-state'
import {
  createGoogleAuthorizationRequest,
  getGoogleOAuthConfig,
  getGoogleRedirectUri,
  getRequestOrigin,
} from '@/lib/auth/google-oauth'
import { getGoogleOAuthConfigProblem } from '@/lib/auth/google-oauth-config'
import { getAuthCookieSameSite } from '@/lib/auth/google-session'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

function redirectToLogin(origin: string, reason: string) {
  const target = new URL('/login', origin)
  target.searchParams.set('error', reason)
  return NextResponse.redirect(target)
}

export async function GET(request: Request) {
  const origin = getRequestOrigin(request)
  const config = getGoogleOAuthConfig()
  if (!config) {
    console.error('Google sign-in is not configured:', { problem: getGoogleOAuthConfigProblem() })
    return redirectToLogin(origin, 'google-config')
  }

  const { searchParams } = new URL(request.url)
  const { authorizeUrl, stateCookieValue } = createGoogleAuthorizationRequest({
    config,
    redirectUri: getGoogleRedirectUri(origin),
    next: searchParams.get('next'),
  })

  const response = NextResponse.redirect(authorizeUrl)
  response.cookies.set(GOOGLE_OAUTH_STATE_COOKIE, stateCookieValue, {
    httpOnly: true,
    secure: true,
    sameSite: getAuthCookieSameSite(),
    path: '/api/auth/google',
    maxAge: GOOGLE_OAUTH_STATE_TTL_SECONDS,
  })
  return response
}
