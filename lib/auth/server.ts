import { cookies } from 'next/headers'
import { createNeonAuth } from '@neon/neon-js/auth/next/server'
import {
  GOOGLE_SESSION_COOKIE,
  NEON_AUTH_SESSION_COOKIE,
  clearGoogleSessionCookie,
  getGoogleSession,
} from '@/lib/auth/google-session'

type NeonAuthInstance = ReturnType<typeof createNeonAuth>
type NeonSessionResult = Awaited<ReturnType<NeonAuthInstance['getSession']>>

let authInstance: NeonAuthInstance | undefined

function createGoogleSessionResult(session: Awaited<ReturnType<typeof getGoogleSession>>) {
  return { data: session, error: null } as unknown as NeonSessionResult
}

function createAuthInstance(): NeonAuthInstance {
  const baseUrl = process.env.NEON_AUTH_BASE_URL || process.env.VITE_NEON_AUTH_URL
  const cookieSecret = process.env.NEON_AUTH_COOKIE_SECRET

  if (!baseUrl) throw new Error('NEON_AUTH_BASE_URL or VITE_NEON_AUTH_URL is required to use Neon Auth.')
  if (!cookieSecret || cookieSecret.length < 32) {
    throw new Error('NEON_AUTH_COOKIE_SECRET must contain at least 32 characters.')
  }

  const neon = createNeonAuth({
    baseUrl,
    cookies: {
      secret: cookieSecret,
      sameSite: process.env.NODE_ENV === 'development' ? 'none' : 'lax',
      sessionDataTtl: 60,
    },
  })

  return new Proxy(neon, {
    get(target, prop, receiver) {
      if (prop === 'getSession') {
        return async (...args: Parameters<NeonAuthInstance['getSession']>) => {
          const store = await cookies()
          const hasNeonSession = store.has(NEON_AUTH_SESSION_COOKIE)
          const googleSession = store.has(GOOGLE_SESSION_COOKIE)
            ? await getGoogleSession().catch(() => null)
            : null

          if (!hasNeonSession && googleSession) return createGoogleSessionResult(googleSession)

          const result = await target.getSession(...args)
          if (!result.error && result.data?.user) return result
          if (googleSession) return createGoogleSessionResult(googleSession)
          return result
        }
      }

      if (prop === 'signOut') {
        return async (...args: Parameters<NeonAuthInstance['signOut']>) => {
          await clearGoogleSessionCookie()
          return target.signOut(...args)
        }
      }

      return Reflect.get(target, prop, receiver)
    },
  }) as NeonAuthInstance
}

export function getAuth() {
  if (authInstance) return authInstance
  authInstance = createAuthInstance()
  return authInstance
}

export const auth = getAuth
