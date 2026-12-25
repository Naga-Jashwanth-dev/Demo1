import 'server-only'
import { cookies } from 'next/headers'
import { eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { authUsers } from '@/lib/db/schema'
import {
  GOOGLE_SESSION_COOKIE,
  GOOGLE_SESSION_TTL_SECONDS,
  buildGoogleSessionSetCookieHeader,
  createGoogleSessionToken,
  verifyGoogleSessionToken,
} from '@/lib/auth/google-session-token'

export { GOOGLE_SESSION_COOKIE } from '@/lib/auth/google-session-token'
export const NEON_AUTH_SESSION_COOKIE = '__Secure-neon-auth.session_token'

const NEON_AUTH_COOKIE_NAMES = [
  '__Secure-neon-auth.session_token',
  '__Secure-neon-auth.local.session_data',
  '__Secure-neon-auth.session_challenge',
  '__Secure-neon-auth.session_challange',
] as const

export type AppSessionUser = {
  id: string
  name: string
  email: string
  emailVerified: boolean
  image: string | null
  role: string | null
  createdAt: Date
  updatedAt: Date
}

export type AppSession = {
  session: {
    id: string
    userId: string
    expiresAt: Date
    createdAt: Date
    updatedAt: Date
  }
  user: AppSessionUser
}

export function getAuthCookieSameSite(): 'lax' | 'none' {
  return process.env.NODE_ENV === 'development' ? 'none' : 'lax'
}

export function isAccountBanned(user: { banned: boolean | null; banExpires: Date | null }, now = Date.now()) {
  if (!user.banned) return false
  return !user.banExpires || user.banExpires.getTime() > now
}

function getSessionSecret() {
  return process.env.NEON_AUTH_COOKIE_SECRET?.trim() || ''
}

export function appendGoogleSessionCookie(response: Response, userId: string, email: string) {
  let token: string
  try {
    token = createGoogleSessionToken({ uid: userId, email }, getSessionSecret())
  } catch (error) {
    console.error('Google session cookie could not be created:', {
      message: error instanceof Error ? error.message : 'Unknown error',
    })
    return
  }

  response.headers.append(
    'set-cookie',
    buildGoogleSessionSetCookieHeader(token, {
      maxAgeSeconds: GOOGLE_SESSION_TTL_SECONDS,
      sameSite: getAuthCookieSameSite(),
    }),
  )
}

export function appendClearedGoogleSessionCookie(response: Response) {
  response.headers.append(
    'set-cookie',
    buildGoogleSessionSetCookieHeader('', {
      maxAgeSeconds: 0,
      sameSite: getAuthCookieSameSite(),
    }),
  )
}

export function appendClearedNeonAuthCookies(response: Response) {
  const sameSite = getAuthCookieSameSite() === 'none' ? 'None' : 'Lax'
  for (const name of NEON_AUTH_COOKIE_NAMES) {
    response.headers.append(
      'set-cookie',
      `${name}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=${sameSite}; Expires=Thu, 01 Jan 1970 00:00:00 GMT`,
    )
  }
}

export async function clearGoogleSessionCookie() {
  try {
    const store = await cookies()
    store.delete(GOOGLE_SESSION_COOKIE)
  } catch {
    // Cookie store is read-only outside route handlers and server actions.
  }
}

export async function getGoogleSession(): Promise<AppSession | null> {
  const secret = getSessionSecret()
  if (!secret) return null

  const store = await cookies()
  const token = store.get(GOOGLE_SESSION_COOKIE)?.value
  const payload = verifyGoogleSessionToken(token, secret)
  if (!payload) return null

  try {
    const [account] = await db
      .select({
        id: authUsers.id,
        name: authUsers.name,
        email: authUsers.email,
        emailVerified: authUsers.emailVerified,
        image: authUsers.image,
        role: authUsers.role,
        banned: authUsers.banned,
        banExpires: authUsers.banExpires,
        createdAt: authUsers.createdAt,
        updatedAt: authUsers.updatedAt,
      })
      .from(authUsers)
      .where(eq(authUsers.id, payload.uid))
      .limit(1)

    if (!account || isAccountBanned(account)) return null

    return {
      session: {
        id: `google:${account.id}`,
        userId: account.id,
        expiresAt: new Date(payload.exp * 1000),
        createdAt: new Date(payload.iat * 1000),
        updatedAt: new Date(payload.iat * 1000),
      },
      user: {
        id: account.id,
        name: account.name,
        email: account.email,
        emailVerified: account.emailVerified,
        image: account.image,
        role: account.role,
        createdAt: account.createdAt,
        updatedAt: account.updatedAt,
      },
    }
  } catch (error) {
    console.error('Google session could not be verified:', {
      message: error instanceof Error ? error.message : 'Unknown error',
    })
    return null
  }
}
