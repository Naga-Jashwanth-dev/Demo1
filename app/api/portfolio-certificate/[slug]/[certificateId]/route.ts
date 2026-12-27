import { and, eq } from 'drizzle-orm'
import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { portfolios } from '@/lib/db/schema'
import { isOwnedPortfolioCertificatePath } from '@/lib/portfolio-certificate-path'
import {
  getPortfolioCertificateContentDisposition,
  isPortfolioCertificateMimeType,
  sanitizePortfolioCertificateFileName,
} from '@/lib/portfolio-certificates'
import { isPortfolioUuid } from '@/lib/portfolio-edit'
import { draftMediaCacheControl, findOwnedUnpublishedPortfolio } from '@/lib/portfolio-preview'
import { getPortfolioCertificateBlob } from '@/lib/profile-blob-storage'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

type RouteContext = { params: Promise<{ slug: string; certificateId: string }> }

export async function GET(request: Request, { params }: RouteContext) {
  const { slug, certificateId } = await params
  if (!isPortfolioUuid(certificateId)) return new NextResponse('Not found', { status: 404 })

  try {
    const [publishedPortfolio] = await db
      .select({
        id: portfolios.id,
        ownerUserId: portfolios.ownerUserId,
        published: portfolios.published,
        highlights: portfolios.highlights,
      })
      .from(portfolios)
      .where(and(eq(portfolios.slug, slug), eq(portfolios.published, true)))
      .limit(1)

    let portfolio: typeof publishedPortfolio | undefined = publishedPortfolio
    let cacheControl = 'public, max-age=60, s-maxage=300, stale-while-revalidate=3600'
    if (!portfolio) {
      const previewPortfolio = await findOwnedUnpublishedPortfolio(slug)
      portfolio = previewPortfolio
        ? {
            id: previewPortfolio.id,
            ownerUserId: previewPortfolio.ownerUserId,
            published: false,
            highlights: previewPortfolio.highlights,
          }
        : undefined
      cacheControl = draftMediaCacheControl
    }

    if (!portfolio?.ownerUserId) return new NextResponse('Not found', { status: 404 })

    const certificate = portfolio.highlights.find(
      (item) => item.kind === 'certification' && item.certificateId === certificateId && item.filePath,
    )
    if (!certificate?.filePath || !certificate.fileType || !isPortfolioCertificateMimeType(certificate.fileType)) {
      return new NextResponse('Not found', { status: 404 })
    }
    if (!isOwnedPortfolioCertificatePath(portfolio.ownerUserId, portfolio.id, certificate.filePath)) {
      return new NextResponse('Not found', { status: 404 })
    }
    if (!process.env.BLOB_READ_WRITE_TOKEN?.trim()) {
      return new NextResponse('Document storage is temporarily unavailable.', { status: 503 })
    }

    const result = await getPortfolioCertificateBlob(certificate.filePath, request.headers.get('if-none-match'))
    if (!result) return new NextResponse('Not found', { status: 404 })

    const headers = {
      ETag: result.blob.etag,
      'Cache-Control': cacheControl,
      'X-Content-Type-Options': 'nosniff',
    }
    if (result.statusCode === 304) return new NextResponse(null, { status: 304, headers })

    const contentType = result.blob.contentType.toLowerCase()
    if (!isPortfolioCertificateMimeType(contentType) || contentType !== certificate.fileType) {
      return new NextResponse('Unsupported document type.', { status: 415 })
    }

    return new NextResponse(result.stream, {
      headers: {
        ...headers,
        'Content-Type': contentType,
        'Content-Disposition': getPortfolioCertificateContentDisposition(
          certificate.fileName || sanitizePortfolioCertificateFileName(certificate.title),
          contentType,
        ),
      },
    })
  } catch (error) {
    console.error('Portfolio certificate document could not be loaded:', {
      name: error instanceof Error ? error.name : 'UnknownError',
    })
    return new NextResponse('Document unavailable', { status: 502 })
  }
}
