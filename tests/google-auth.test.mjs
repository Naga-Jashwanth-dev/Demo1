import assert from 'node:assert/strict'
import test from 'node:test'
import {
  GOOGLE_SESSION_COOKIE,
  GOOGLE_SESSION_TTL_SECONDS,
  buildGoogleSessionSetCookieHeader,
  createGoogleSessionToken,
  verifyGoogleSessionToken,
} from '../lib/auth/google-session-token.ts'
import {
  decodeGoogleOAuthStateCookie,
  encodeGoogleOAuthStateCookie,
  getSafeRedirectPath,
  googleOAuthStatesMatch,
} from '../lib/auth/google-oauth-state.ts'
import {
  getGoogleOAuthConfig,
  getGoogleOAuthConfigProblem,
  getRequestOrigin,
} from '../lib/auth/google-oauth-config.ts'

const secret = 'test-secret-that-is-long-enough-for-signing-1234'
const userId = 'b0e7c9b2-4b0f-4c17-9a3e-1e8f5b4a6c21'

test('round-trips a signed Google session token', () => {
  const token = createGoogleSessionToken({ uid: userId, email: 'Person@Example.com' }, secret, 1_000)
  const payload = verifyGoogleSessionToken(token, secret, 1_000)

  assert.ok(payload)
  assert.equal(payload.uid, userId)
  assert.equal(payload.email, 'person@example.com')
  assert.equal(payload.iat, 1_000)
  assert.equal(payload.exp, 1_000 + GOOGLE_SESSION_TTL_SECONDS)
})

test('rejects tampered, expired, and foreign tokens', () => {
  const token = createGoogleSessionToken({ uid: userId, email: 'person@example.com' }, secret, 1_000)

  assert.equal(verifyGoogleSessionToken(token, secret, 1_000 + GOOGLE_SESSION_TTL_SECONDS + 1), null)
  assert.equal(verifyGoogleSessionToken(token, 'another-secret-that-is-also-long-enough-1234', 1_000), null)
  assert.equal(verifyGoogleSessionToken(null, secret, 1_000), null)
  assert.equal(verifyGoogleSessionToken('not-a-token', secret, 1_000), null)

  const [encodedPayload, signature] = token.split('.')
  const forgedPayload = Buffer.from(JSON.stringify({ v: 1, uid: 'attacker', email: 'a@b.c', iat: 1_000, exp: 9_999_999_999 }))
    .toString('base64url')
  assert.equal(verifyGoogleSessionToken(`${forgedPayload}.${signature}`, secret, 1_000), null)
  assert.equal(verifyGoogleSessionToken(`${encodedPayload}.`, secret, 1_000), null)
  assert.equal(verifyGoogleSessionToken(`${encodedPayload}.${signature}.extra`, secret, 1_000), null)
})

test('serializes the session cookie with hardened attributes', () => {
  const cookie = buildGoogleSessionSetCookieHeader('token-value', { maxAgeSeconds: 3600, sameSite: 'lax' })
  assert.match(cookie, new RegExp(`^${GOOGLE_SESSION_COOKIE}=token-value;`))
  assert.match(cookie, /Path=\//)
  assert.match(cookie, /Max-Age=3600/)
  assert.match(cookie, /HttpOnly/)
  assert.match(cookie, /Secure/)
  assert.match(cookie, /SameSite=Lax/)

  const cleared = buildGoogleSessionSetCookieHeader('', { maxAgeSeconds: 0, sameSite: 'none' })
  assert.match(cleared, /Max-Age=0/)
  assert.match(cleared, /SameSite=None/)
  assert.match(cleared, /Expires=Thu, 01 Jan 1970 00:00:00 GMT/)
})

test('sanitizes redirect destinations', () => {
  assert.equal(getSafeRedirectPath('/'), '/')
  assert.equal(getSafeRedirectPath('/membership?plan=pro#top'), '/membership?plan=pro#top')
  assert.equal(getSafeRedirectPath('https://evil.example/phish'), '/')
  assert.equal(getSafeRedirectPath('//evil.example'), '/')
  assert.equal(getSafeRedirectPath('/\\evil.example'), '/')
  assert.equal(getSafeRedirectPath('javascript:alert(1)'), '/')
  assert.equal(getSafeRedirectPath('/line\nbreak'), '/')
  assert.equal(getSafeRedirectPath(null), '/')
})

test('validates OAuth state cookies and state comparison', () => {
  const state = {
    state: 'random-state',
    codeVerifier: 'verifier-value',
    redirectUri: 'https://www.infinitycoders-ai.cv/api/auth/google/callback',
    next: '/',
  }
  const cookieValue = encodeGoogleOAuthStateCookie(state)

  assert.deepEqual(decodeGoogleOAuthStateCookie(cookieValue), state)
  assert.equal(decodeGoogleOAuthStateCookie('not-json'), null)
  assert.equal(decodeGoogleOAuthStateCookie(null), null)
  assert.equal(
    decodeGoogleOAuthStateCookie(encodeGoogleOAuthStateCookie({ ...state, redirectUri: 'javascript:alert(1)' })),
    null,
  )
  assert.equal(decodeGoogleOAuthStateCookie(encodeGoogleOAuthStateCookie({ ...state, next: '//evil.example' }))?.next, '/')
  assert.equal(googleOAuthStatesMatch('expected', 'expected'), true)
  assert.equal(googleOAuthStatesMatch('expected', 'different'), false)
  assert.equal(googleOAuthStatesMatch('expected', ''), false)
  assert.equal(googleOAuthStatesMatch('expected', null), false)
})

test('requires a full Google client ID and secret, ignoring stray quotes', () => {
  const clientId = '123456789012-abcdefghijklmnopqrstuvwxyzabcdef.apps.googleusercontent.com'

  assert.deepEqual(
    getGoogleOAuthConfig({ GOOGLE_CLIENT_ID: clientId, GOOGLE_CLIENT_SECRET: 'GOCSPX-secret' }),
    { clientId, clientSecret: 'GOCSPX-secret' },
  )
  assert.deepEqual(
    getGoogleOAuthConfig({
      GOOGLE_CLIENT_ID: ` "${clientId}" `,
      GOOGLE_CLIENT_SECRET: '"GOCSPX-secret"',
    }),
    { clientId, clientSecret: 'GOCSPX-secret' },
  )

  assert.equal(getGoogleOAuthConfig({}), null)
  assert.equal(getGoogleOAuthConfig({ GOOGLE_CLIENT_ID: clientId }), null)
  assert.equal(getGoogleOAuthConfig({ GOOGLE_CLIENT_ID: '123456789012', GOOGLE_CLIENT_SECRET: 'secret' }), null)
  assert.equal(
    getGoogleOAuthConfig({
      GOOGLE_CLIENT_ID: clientId,
      GOOGLE_CLIENT_SECRET: '\n  ',
    }),
    null,
  )
})

test('reports which Google credential is unusable', () => {
  const clientId = '123456789012-abcdefghijklmnopqrstuvwxyzabcdef.apps.googleusercontent.com'

  assert.equal(getGoogleOAuthConfigProblem({}), 'missing-client-id')
  assert.equal(getGoogleOAuthConfigProblem({ GOOGLE_CLIENT_ID: '123456789012' }), 'invalid-client-id')
  assert.equal(getGoogleOAuthConfigProblem({ GOOGLE_CLIENT_ID: clientId }), 'missing-client-secret')
  assert.equal(
    getGoogleOAuthConfigProblem({
      GOOGLE_CLIENT_ID: clientId,
      GOOGLE_CLIENT_SECRET: 'abcdefghijklmnopqrstuvwxyzabcdef.apps.googleusercontent.com',
    }),
    'client-secret-is-client-id-tail',
  )
  assert.equal(
    getGoogleOAuthConfigProblem({ GOOGLE_CLIENT_ID: clientId, GOOGLE_CLIENT_SECRET: 'GOCSPX-secret' }),
    null,
  )
})

test('derives the public origin from forwarded headers', () => {
  assert.equal(
    getRequestOrigin(
      new Request('http://internal.service:3000/api/auth/google/start', {
        headers: {
          host: 'internal.service:3000',
          'x-forwarded-host': 'www.infinitycoders-ai.cv, internal.service',
          'x-forwarded-proto': 'https',
        },
      }),
    ),
    'https://www.infinitycoders-ai.cv',
  )
  assert.equal(
    getRequestOrigin(new Request('http://localhost:3000/api/auth/google/start')),
    'http://localhost:3000',
  )
  assert.equal(
    getRequestOrigin(
      new Request('https://preview.v0.build/api/auth/google/start', {
        headers: { 'x-forwarded-host': 'bad host/<script>' },
      }),
    ),
    'https://preview.v0.build',
  )
})
