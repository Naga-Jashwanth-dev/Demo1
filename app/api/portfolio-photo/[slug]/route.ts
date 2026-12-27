import { and, eq } from 'drizzle-orm'
import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { portfolios } from '@/lib/db/schema'
import { draftMediaCacheControl, findOwnedUnpublishedPortfolio } from '@/lib/portfolio-preview'

export const runtime = 'nodejs'

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const [publishedProfile] = await db.select({ photoPath: portfolios.photoPath }).from(portfolios).where(and(eq(portfolios.slug, slug), eq(portfolios.published, true))).limit(1)
  let profile = publishedProfile
  let cacheControl = 'public, max-age=60, s-maxage=300, stale-while-revalidate=3600'
  if (!profile) {
    const previewProfile = await findOwnedUnpublishedPortfolio(slug)
    if (!previewProfile) return new NextResponse('Not found', { status: 404 })
    profile = { photoPath: previewProfile.photoPath }
    cacheControl = draftMediaCacheControl
  }
  if (!profile.photoPath) return new NextResponse('Not found', { status: 404 })

  let photoUrl: URL
  try {
    photoUrl = new URL(profile.photoPath)
  } catch {
    return new NextResponse('Not found', { status: 404 })
  }
  if (photoUrl.protocol !== 'https:' || !photoUrl.hostname.endsWith('.public.blob.vercel-storage.com')) {
    return new NextResponse('Not found', { status: 404 })
  }

  let response: Response | undefined
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      response = await fetch(photoUrl, { cache: 'no-store', signal: AbortSignal.timeout(8000) })
      if (response.ok || (response.status < 500 && response.status !== 429)) break
      await response.body?.cancel()
    } catch {
      if (attempt === 1) return new NextResponse('Image unavailable', { status: 502 })
    }
    if (attempt === 0) await new Promise((resolve) => setTimeout(resolve, 250))
  }

  if (!response) return new NextResponse('Image unavailable', { status: 502 })

  const contentType = response.headers.get('content-type')
  if (!response.ok || !response.body || !contentType || !/^image\/(jpeg|png|webp)$/i.test(contentType)) {
    return new NextResponse('Image unavailable', { status: 502 })
  }

  return new NextResponse(response.body, {
    headers: {
      'Content-Type': contentType,
      'Cache-Control': cacheControl,
      'X-Content-Type-Options': 'nosniff',
    },
  })
}
