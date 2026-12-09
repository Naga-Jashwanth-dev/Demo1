import { randomUUID } from 'node:crypto'
import { and, eq, isNull, sql } from 'drizzle-orm'
import { auth, currentUser } from '@clerk/nextjs/server'
import { canAccessAdmin } from '@/lib/auth/admin-policy'
import { db } from '@/lib/db'
import { appUsers } from '@/lib/db/schema'

export async function getCurrentAccount() {
  const { userId } = await auth()
  if (!userId) return { authenticated: false as const, account: null }

  const clerkUser = await currentUser()
  if (!clerkUser || clerkUser.id !== userId) return { authenticated: false as const, account: null }

  const primaryEmail = clerkUser.emailAddresses.find(({ id }) => id === clerkUser.primaryEmailAddressId)
  const email = primaryEmail?.emailAddress.trim().toLowerCase()
  const emailVerified = primaryEmail?.verification?.status === 'verified'
  if (!email || !emailVerified) return { authenticated: false as const, account: null }

  let [account] = await db.select().from(appUsers).where(eq(appUsers.clerkUserId, userId)).limit(1)

  if (!account) {
    const [legacyMatch] = await db.select({ id: appUsers.id }).from(appUsers)
      .where(and(sql`lower(${appUsers.email}) = ${email}`, isNull(appUsers.clerkUserId)))
      .limit(2)

    if (legacyMatch) {
      const matchingRows = await db.select({ id: appUsers.id }).from(appUsers)
        .where(and(sql`lower(${appUsers.email}) = ${email}`, isNull(appUsers.clerkUserId)))
        .limit(2)
      if (matchingRows.length === 1) {
        await db.update(appUsers).set({ clerkUserId: userId, updatedAt: new Date() })
          .where(and(eq(appUsers.id, legacyMatch.id), isNull(appUsers.clerkUserId)))
      }
    } else {
      await db.insert(appUsers).values({
        id: randomUUID(),
        clerkUserId: userId,
        name: clerkUser.fullName?.trim() || email.split('@')[0],
        email,
        emailVerified: true,
        image: clerkUser.imageUrl || null,
      }).onConflictDoNothing()
    }
    ;[account] = await db.select().from(appUsers).where(eq(appUsers.clerkUserId, userId)).limit(1)
  } else {
    const nextName = clerkUser.fullName?.trim() || account.name
    await db.update(appUsers).set({ name: nextName, email, emailVerified: true, image: clerkUser.imageUrl || null, updatedAt: new Date() })
      .where(eq(appUsers.id, account.id))
    account = { ...account, name: nextName, email, emailVerified: true, image: clerkUser.imageUrl || null }
  }

  if (!account || (account.banned && (!account.banExpires || account.banExpires.getTime() > Date.now()))) {
    return { authenticated: false as const, account: null }
  }

  return {
    authenticated: true as const,
    account: {
      id: account.id,
      name: account.name,
      email: account.email,
      role: account.role,
      createdAt: account.createdAt,
      clerkUserId: account.clerkUserId,
      banned: account.banned,
      banExpires: account.banExpires,
    },
  }
}

export async function getAdminAccount() {
  const current = await getCurrentAccount()
  return canAccessAdmin(current.account) ? current.account : null
}
