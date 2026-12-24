import 'server-only'
import { eq } from 'drizzle-orm'
import { getAuth } from '@/lib/auth/server'
import { db } from '@/lib/db'
import { portfolios } from '@/lib/db/schema'
import { isPortfolioUuid } from '@/lib/portfolio-edit'

export type PortfolioRecord = typeof portfolios.$inferSelect

export type PortfolioEditAccess =
  | { status: 'authorized'; portfolio: PortfolioRecord; userId: string }
  | { status: 'not_found' }
  | { status: 'unauthenticated' }
  | { status: 'forbidden' }

export async function getPortfolioById(id: string) {
  if (!isPortfolioUuid(id)) return null
  const [portfolio] = await db.select().from(portfolios).where(eq(portfolios.id, id)).limit(1)
  return portfolio ?? null
}

export async function getPortfolioEditAccess(id: string): Promise<PortfolioEditAccess> {
  const portfolio = await getPortfolioById(id)
  if (!portfolio) return { status: 'not_found' }

  const sessionResult = await getAuth().getSession()
  const userId = sessionResult.error ? undefined : sessionResult.data?.user?.id
  if (!userId) return { status: 'unauthenticated' }
  if (!portfolio.ownerUserId || portfolio.ownerUserId !== userId) return { status: 'forbidden' }

  return { status: 'authorized', portfolio, userId }
}
