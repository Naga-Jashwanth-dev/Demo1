import { count, desc, eq } from 'drizzle-orm'
import { clerkClient } from '@clerk/nextjs/server'
import { NextResponse } from 'next/server'
import { z } from 'zod'
import { getCurrentAccount } from '@/lib/auth/admin'
import { canAccessAdmin } from '@/lib/auth/admin-policy'
import { db } from '@/lib/db'
import { appUsers, portfolios, resumes, userProfiles } from '@/lib/db/schema'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const accountStatusSchema = z.object({
  accountId: z.string().uuid(),
  banned: z.boolean(),
}).strict()

export async function PATCH(request: Request) {
  const current = await getCurrentAccount()
  if (!current.authenticated) return NextResponse.json({ error: 'Sign in to continue.' }, { status: 401 })
  if (!canAccessAdmin(current.account)) return NextResponse.json({ error: 'Administrator access required.' }, { status: 403 })

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 })
  }

  const parsed = accountStatusSchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: 'Choose a valid account status.' }, { status: 400 })
  if (parsed.data.banned && current.account?.id === parsed.data.accountId) {
    return NextResponse.json({ error: 'You cannot suspend your current administrator account.' }, { status: 400 })
  }

  try {
    const [target] = await db.select({ id: appUsers.id, clerkUserId: appUsers.clerkUserId })
      .from(appUsers).where(eq(appUsers.id, parsed.data.accountId)).limit(1)
    if (!target) return NextResponse.json({ error: 'The account could not be found.' }, { status: 404 })

    if (parsed.data.banned) {
      await db.update(appUsers).set({ banned: true, banReason: 'Suspended by an administrator.', updatedAt: new Date() })
        .where(eq(appUsers.id, target.id))
      if (target.clerkUserId) await (await clerkClient()).users.banUser(target.clerkUserId)
    } else {
      if (target.clerkUserId) await (await clerkClient()).users.unbanUser(target.clerkUserId)
      await db.update(appUsers).set({ banned: false, banReason: null, banExpires: null, updatedAt: new Date() })
        .where(eq(appUsers.id, target.id))
    }

    return NextResponse.json({ accountId: parsed.data.accountId, banned: parsed.data.banned })
  } catch (error) {
    console.error('Admin account status could not be updated:', error)
    return NextResponse.json({ error: 'The account status could not be updated. Please try again.' }, { status: 500 })
  }
}

export async function GET() {
  const { authenticated, account } = await getCurrentAccount()
  if (!authenticated) return NextResponse.json({ error: 'Sign in to continue.' }, { status: 401 })
  if (!canAccessAdmin(account)) return NextResponse.json({ error: 'Administrator access required.' }, { status: 403 })

  try {
    const [accounts, portfolioRows, resumeCount] = await Promise.all([
      db
        .select({
          id: appUsers.id,
          name: appUsers.name,
          email: appUsers.email,
          role: appUsers.role,
          banned: appUsers.banned,
          banExpires: appUsers.banExpires,
          createdAt: appUsers.createdAt,
          phoneNumber: userProfiles.phoneNumber,
        })
        .from(appUsers)
        .leftJoin(userProfiles, eq(appUsers.id, userProfiles.userId))
        .orderBy(desc(appUsers.createdAt)),
      db
        .select({
          id: portfolios.id,
          slug: portfolios.slug,
          name: portfolios.name,
          title: portfolios.title,
          location: portfolios.location,
          published: portfolios.published,
          createdAt: portfolios.createdAt,
          ownerUserId: portfolios.ownerUserId,
          ownerName: appUsers.name,
          ownerEmail: appUsers.email,
        })
        .from(portfolios)
        .leftJoin(appUsers, eq(portfolios.ownerUserId, appUsers.id))
        .orderBy(desc(portfolios.createdAt)),
      db.select({ value: count() }).from(resumes),
    ])

    return NextResponse.json({ accounts, portfolios: portfolioRows, resumeCount: resumeCount[0]?.value ?? 0 })
  } catch (error) {
    console.error('Admin overview could not be loaded:', error)
    return NextResponse.json({ error: 'The admin records could not be loaded. Please try again.' }, { status: 500 })
  }
}
