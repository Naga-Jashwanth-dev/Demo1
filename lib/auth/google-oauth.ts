import 'server-only'
import { createHash, randomBytes } from 'node:crypto'
import {
  encodeGoogleOAuthStateCookie,
  getSafeRedirectPath,
} from '@/lib/auth/google-oauth-state'
import {
  getGoogleOAuthConfig,
  getRequestOrigin,
  type GoogleOAuthConfig,
} from '@/lib/auth/google-oauth-config'

export { getGoogleOAuthConfig, getRequestOrigin, type GoogleOAuthConfig }

const googleAuthorizeEndpoint = 'https://accounts.google.com/o/oauth2/v2/auth'
const googleTokenEndpoint = 'https://oauth2.googleapis.com/token'
const googleUserInfoEndpoint = 'https://openidconnect.googleapis.com/v1/userinfo'
const googleRequestTimeoutMs = 10_000

export type GoogleProfile = {
  sub: string
  email: string
  name: string
  picture: string | null
}

export function getGoogleRedirectUri(origin: string) {
  return new URL('/api/auth/google/callback', origin).toString()
}

export function createGoogleAuthorizationRequest(input: {
  config: GoogleOAuthConfig
  redirectUri: string
  next?: string | null
}) {
  const state = randomBytes(24).toString('base64url')
  const codeVerifier = randomBytes(32).toString('base64url')
  const codeChallenge = createHash('sha256').update(codeVerifier).digest('base64url')
  const next = getSafeRedirectPath(input.next)

  const authorizeUrl = new URL(googleAuthorizeEndpoint)
  authorizeUrl.searchParams.set('client_id', input.config.clientId)
  authorizeUrl.searchParams.set('redirect_uri', input.redirectUri)
  authorizeUrl.searchParams.set('response_type', 'code')
  authorizeUrl.searchParams.set('scope', 'openid email profile')
  authorizeUrl.searchParams.set('state', state)
  authorizeUrl.searchParams.set('code_challenge', codeChallenge)
  authorizeUrl.searchParams.set('code_challenge_method', 'S256')
  authorizeUrl.searchParams.set('prompt', 'select_account')
  authorizeUrl.searchParams.set('access_type', 'online')

  const stateCookieValue = encodeGoogleOAuthStateCookie({
    state,
    codeVerifier,
    redirectUri: input.redirectUri,
    next,
  })

  return { authorizeUrl: authorizeUrl.toString(), stateCookieValue }
}

export type GoogleTokenExchangeResult =
  | { accessToken: string }
  | { error: 'invalid_client' | 'failed' }

export async function exchangeGoogleAuthorizationCode(input: {
  config: GoogleOAuthConfig
  code: string
  codeVerifier: string
  redirectUri: string
}): Promise<GoogleTokenExchangeResult> {
  const body = new URLSearchParams({
    code: input.code,
    client_id: input.config.clientId,
    client_secret: input.config.clientSecret,
    redirect_uri: input.redirectUri,
    grant_type: 'authorization_code',
    code_verifier: input.codeVerifier,
  })

  try {
    const response = await fetch(googleTokenEndpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
      cache: 'no-store',
      signal: AbortSignal.timeout(googleRequestTimeoutMs),
    })

    if (!response.ok) {
      const failure = (await response.json().catch(() => null)) as { error?: unknown } | null
      const failureCode = typeof failure?.error === 'string' ? failure.error : 'unknown'
      console.error('Google token exchange failed:', {
        status: response.status,
        error: failureCode,
      })
      return { error: failureCode === 'invalid_client' ? 'invalid_client' : 'failed' }
    }

    const payload = (await response.json().catch(() => null)) as { access_token?: unknown } | null
    return typeof payload?.access_token === 'string' && payload.access_token
      ? { accessToken: payload.access_token }
      : { error: 'failed' }
  } catch (error) {
    console.error('Google token exchange request failed:', {
      message: error instanceof Error ? error.message : 'Unknown error',
    })
    return { error: 'failed' }
  }
}

export async function fetchGoogleProfile(accessToken: string): Promise<GoogleProfile | null> {
  try {
    const response = await fetch(googleUserInfoEndpoint, {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: 'no-store',
      signal: AbortSignal.timeout(googleRequestTimeoutMs),
    })
    if (!response.ok) return null

    const payload = (await response.json().catch(() => null)) as Record<string, unknown> | null
    if (!payload) return null

    const sub = typeof payload.sub === 'string' ? payload.sub : ''
    const email = typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : ''
    const emailVerified = payload.email_verified === true || payload.email_verified === 'true'
    if (!sub || !email || !emailVerified) return null

    const rawName = typeof payload.name === 'string' ? payload.name.trim() : ''
    const name = (rawName || email.split('@')[0] || 'Google user').slice(0, 120)
    const picture = typeof payload.picture === 'string' && /^https:\/\//i.test(payload.picture)
      ? payload.picture
      : null

    return { sub, email, name, picture }
  } catch (error) {
    console.error('Google profile request failed:', {
      message: error instanceof Error ? error.message : 'Unknown error',
    })
    return null
  }
}
