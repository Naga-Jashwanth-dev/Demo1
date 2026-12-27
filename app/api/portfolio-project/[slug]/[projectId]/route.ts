import { and, eq } from 'drizzle-orm'
import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { portfolios } from '@/lib/db/schema'
import {
  getPortfolioProjectContentDisposition,
  isPortfolioProjectFileType,
  sanitizePortfolioProjectFileName,
} from '@/lib/portfolio-project-files'
import { isOwnedPortfolioProjectPath } from '@/lib/portfolio-project-path'
import { isPortfolioUuid } from '@/lib/portfolio-edit'
import { draftMediaCacheControl, findOwnedUnpublishedPortfolio } from '@/lib/portfolio-preview'
import { getPortfolioProjectBlob } from '@/lib/profile-blob-storage'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

type RouteContext = { params: Promise<{ slug: string; projectId: string }> }

export async function GET(_request: Request, { params }: RouteContext) {
  const { slug, projectId } = await params
  if (!isPortfolioUuid(projectId)) return new NextResponse('Not found', { status: 404 })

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

    const project = portfolio.highlights.find(
      (item) => item.kind === 'highlight' && item.projectId === projectId && item.filePath,
    )
    if (!project?.filePath || !project.fileType || !isPortfolioProjectFileType(project.fileType)) {
      return new NextResponse('Not found', { status: 404 })
    }
    if (!isOwnedPortfolioProjectPath(portfolio.ownerUserId, portfolio.id, project.filePath)) {
      return new NextResponse('Not found', { status: 404 })
    }
    if (!process.env.BLOB_READ_WRITE_TOKEN?.trim()) {
      return new NextResponse('File storage is temporarily unavailable.', { status: 503 })
    }

    const result = await getPortfolioProjectBlob(project.filePath)
    if (!result) return new NextResponse('Not found', { status: 404 })

    const extension = project.filePath.split('.').pop()?.toLowerCase() || 'zip'
    const fileName = project.fileName
      ? sanitizePortfolioProjectFileName(project.fileName)
      : sanitizePortfolioProjectFileName(`${project.title.trim() || 'project'}.${extension}`)

    return new NextResponse(result.stream, {
      headers: {
        'Content-Type': 'application/octet-stream',
        'Content-Disposition': getPortfolioProjectContentDisposition(fileName),
        'Cache-Control': cacheControl,
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': "default-src 'none'; sandbox",
      },
    })
  } catch (error) {
    console.error('Portfolio project file could not be loaded:', {
      name: error instanceof Error ? error.name : 'UnknownError',
    })
    return new NextResponse('Project file unavailable', { status: 502 })
  }
}
