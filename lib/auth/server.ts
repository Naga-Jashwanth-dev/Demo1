import { createNeonAuth } from '@neon/neon-js/auth/next/server'

let authInstance: ReturnType<typeof createNeonAuth> | undefined

export function getAuth() {
  if (authInstance) return authInstance

  const baseUrl = process.env.NEON_AUTH_BASE_URL || process.env.VITE_NEON_AUTH_URL
  const cookieSecret = process.env.NEON_AUTH_COOKIE_SECRET

  if (!baseUrl) throw new Error('NEON_AUTH_BASE_URL or VITE_NEON_AUTH_URL is required to use Neon Auth.')
  if (!cookieSecret || cookieSecret.length < 32) {
    throw new Error('NEON_AUTH_COOKIE_SECRET must contain at least 32 characters.')
  }

  authInstance = createNeonAuth({
    baseUrl,
    cookies: {
      secret: cookieSecret,
      sameSite: process.env.NODE_ENV === 'development' ? 'none' : 'lax',
      sessionDataTtl: 60,
    },
  })

  return authInstance
}

export const auth = getAuth
