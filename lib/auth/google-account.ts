import 'server-only'
import { randomUUID } from 'node:crypto'
import { and, eq, sql } from 'drizzle-orm'
import { db } from '@/lib/db'
import { authAccounts, authUsers } from '@/lib/db/schema'
import { isAccountBanned } from '@/lib/auth/google-session'
import type { GoogleProfile } from '@/lib/auth/google-oauth'

export type GoogleSignInResult =
  | { status: 'ok'; userId: string; email: string }
  | { status: 'blocked' }

type AuthUserRow = typeof authUsers.$inferSelect

async function findOrCreateGoogleAccount(profile: GoogleProfile): Promise<GoogleSignInResult> {
  const now = new Date()
  const email = profile.email.trim().toLowerCase()

  return db.transaction(async (tx) => {
    const [linked] = await tx
      .select({ user: authUsers })
      .from(authAccounts)
      .innerJoin(authUsers, eq(authUsers.id, authAccounts.userId))
      .where(and(eq(authAccounts.providerId, 'google'), eq(authAccounts.accountId, profile.sub)))
      .limit(1)

    let user: AuthUserRow | undefined = linked?.user

    if (!user) {
      const [existingByEmail] = await tx
        .select()
        .from(authUsers)
        .where(sql`lower(${authUsers.email}) = ${email}`)
        .limit(1)
      user = existingByEmail

      if (user) {
        const [linkedGoogle] = await tx
          .select({ id: authAccounts.id })
          .from(authAccounts)
          .where(and(eq(authAccounts.userId, user.id), eq(authAccounts.providerId, 'google')))
          .limit(1)

        if (!linkedGoogle) {
          await tx.insert(authAccounts).values({
            accountId: profile.sub,
            providerId: 'google',
            userId: user.id,
            createdAt: now,
            updatedAt: now,
          })
        }
      }
    }

    if (user && !user.emailVerified) {
      const [verified] = await tx
        .update(authUsers)
        .set({ emailVerified: true, updatedAt: now })
        .where(eq(authUsers.id, user.id))
        .returning()
      if (verified) user = verified
    }

    if (!user) {
      const [created] = await tx
        .insert(authUsers)
        .values({
          id: randomUUID(),
          name: profile.name || email.split('@')[0] || 'Google user',
          email,
          emailVerified: true,
          image: profile.picture,
          role: 'user',
          createdAt: now,
          updatedAt: now,
        })
        .returning()

      await tx.insert(authAccounts).values({
        accountId: profile.sub,
        providerId: 'google',
        userId: created.id,
        createdAt: now,
        updatedAt: now,
      })
      user = created
    }

    if (isAccountBanned(user)) return { status: 'blocked' as const }
    return { status: 'ok' as const, userId: user.id, email: user.email }
  })
}

export async function resolveGoogleAccount(profile: GoogleProfile): Promise<GoogleSignInResult> {
  try {
    return await findOrCreateGoogleAccount(profile)
  } catch (error) {
    if ((error as { code?: unknown } | null)?.code === '23505') {
      // A concurrent sign-in created the same account first; retrying reads the existing rows.
      return findOrCreateGoogleAccount(profile)
    }
    throw error
  }
}
