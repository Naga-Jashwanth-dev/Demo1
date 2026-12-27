import { and, eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { portfolios } from '@/lib/db/schema'
import { getAuth } from '@/lib/auth/server'

// Draft previews stay private: only the signed-in owner may load an unpublished portfolio
// and the media attached to it. Media routes call this only after their public lookup misses.
export async function findOwnedUnpublishedPortfolio(slug: string) {
  let ownerUserId: string | undefined
  try {
    const sessionResult = await getAuth().getSession()
    if (sessionResult.error) return null
    ownerUserId = sessionResult.data?.user?.id
  } catch {
    return null
  }
  if (!ownerUserId) return null

  const [portfolio] = await db
    .select({
      id: portfolios.id,
      ownerUserId: portfolios.ownerUserId,
      photoPath: portfolios.photoPath,
      highlights: portfolios.highlights,
    })
    .from(portfolios)
    .where(and(
      eq(portfolios.slug, slug),
      eq(portfolios.ownerUserId, ownerUserId),
      eq(portfolios.published, false),
    ))
    .limit(1)
  return portfolio ?? null
}

export const draftMediaCacheControl = 'private, no-store'
