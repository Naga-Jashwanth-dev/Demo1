import { timingSafeEqual } from 'node:crypto'

export const GOOGLE_OAUTH_STATE_COOKIE = 'ic_google_oauth_state'
export const GOOGLE_OAUTH_STATE_TTL_SECONDS = 10 * 60

export type GoogleOAuthState = {
  state: string
  codeVerifier: string
  redirectUri: string
  next: string
}

const internalBase = 'https://app.invalid'

export function getSafeRedirectPath(value: string | null | undefined) {
  if (!value) return '/'
  if (!value.startsWith('/') || value.startsWith('//') || value.includes('\\')) return '/'
  if (/[\u0000-\u001f\u007f]/.test(value)) return '/'

  try {
    const parsed = new URL(value, internalBase)
    if (parsed.origin !== internalBase) return '/'
    return `${parsed.pathname}${parsed.search}${parsed.hash}`
  } catch {
    return '/'
  }
}

function decodeBase64Url(value: string) {
  return Buffer.from(value, 'base64url').toString('utf8')
}

export function encodeGoogleOAuthStateCookie(payload: GoogleOAuthState) {
  return Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url')
}

export function decodeGoogleOAuthStateCookie(value: string | null | undefined): GoogleOAuthState | null {
  if (!value) return null
  try {
    const parsed: unknown = JSON.parse(decodeBase64Url(value))
    if (!parsed || typeof parsed !== 'object') return null
    const record = parsed as Record<string, unknown>
    if (typeof record.state !== 'string' || !record.state) return null
    if (typeof record.codeVerifier !== 'string' || !record.codeVerifier) return null
    if (typeof record.redirectUri !== 'string' || !/^https?:\/\//.test(record.redirectUri)) return null
    if (typeof record.next !== 'string') return null

    return {
      state: record.state,
      codeVerifier: record.codeVerifier,
      redirectUri: record.redirectUri,
      next: getSafeRedirectPath(record.next),
    }
  } catch {
    return null
  }
}

export function googleOAuthStatesMatch(expected: string, received: string | null | undefined) {
  if (!expected || !received) return false
  const expectedBytes = Buffer.from(expected)
  const receivedBytes = Buffer.from(received)
  return expectedBytes.length === receivedBytes.length && timingSafeEqual(expectedBytes, receivedBytes)
}
