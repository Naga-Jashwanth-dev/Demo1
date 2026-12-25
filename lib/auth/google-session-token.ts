import { createHmac, timingSafeEqual } from 'node:crypto'

export const GOOGLE_SESSION_COOKIE = 'ic_google_session'
export const GOOGLE_SESSION_TTL_SECONDS = 60 * 60 * 24 * 30

export type GoogleSessionTokenPayload = {
  v: 1
  uid: string
  email: string
  iat: number
  exp: number
}

const signingKeyLabel = 'infinity-coders-google-session-v1'

function deriveSigningKey(secret: string) {
  return createHmac('sha256', secret).update(signingKeyLabel).digest()
}

function sign(encodedPayload: string, secret: string) {
  return createHmac('sha256', deriveSigningKey(secret)).update(encodedPayload).digest('base64url')
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

export function createGoogleSessionToken(
  subject: { uid: string; email: string },
  secret: string,
  nowSeconds = Math.floor(Date.now() / 1000),
) {
  if (!secret || secret.length < 32) throw new Error('Session signing secret is unavailable.')
  if (!subject.uid || !subject.email) throw new Error('Session subject is incomplete.')

  const payload: GoogleSessionTokenPayload = {
    v: 1,
    uid: subject.uid,
    email: subject.email.trim().toLowerCase(),
    iat: nowSeconds,
    exp: nowSeconds + GOOGLE_SESSION_TTL_SECONDS,
  }
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url')
  return `${encodedPayload}.${sign(encodedPayload, secret)}`
}

export function verifyGoogleSessionToken(
  token: string | null | undefined,
  secret: string,
  nowSeconds = Math.floor(Date.now() / 1000),
): GoogleSessionTokenPayload | null {
  if (!token || !secret || secret.length < 32) return null

  const parts = token.split('.')
  if (parts.length !== 2) return null
  const [encodedPayload, signature] = parts
  if (!encodedPayload || !signature) return null

  const expected = Buffer.from(sign(encodedPayload, secret), 'base64url')
  const provided = Buffer.from(signature, 'base64url')
  if (expected.length !== provided.length || !timingSafeEqual(expected, provided)) return null

  try {
    const payload: unknown = JSON.parse(Buffer.from(encodedPayload, 'base64url').toString('utf8'))
    if (!isRecord(payload)) return null
    if (payload.v !== 1) return null
    if (typeof payload.uid !== 'string' || !payload.uid) return null
    if (typeof payload.email !== 'string' || !payload.email) return null
    if (typeof payload.iat !== 'number' || typeof payload.exp !== 'number') return null
    if (payload.exp <= nowSeconds) return null

    return { v: 1, uid: payload.uid, email: payload.email, iat: payload.iat, exp: payload.exp }
  } catch {
    return null
  }
}

export function buildGoogleSessionSetCookieHeader(
  value: string,
  options: { maxAgeSeconds: number; sameSite: 'lax' | 'none' },
) {
  const parts = [
    `${GOOGLE_SESSION_COOKIE}=${value}`,
    'Path=/',
    `Max-Age=${Math.max(0, Math.floor(options.maxAgeSeconds))}`,
    'HttpOnly',
    'Secure',
    options.sameSite === 'none' ? 'SameSite=None' : 'SameSite=Lax',
  ]
  if (options.maxAgeSeconds <= 0) parts.push('Expires=Thu, 01 Jan 1970 00:00:00 GMT')
  return parts.join('; ')
}
