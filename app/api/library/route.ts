import { and, desc, eq } from 'drizzle-orm'
import { NextResponse } from 'next/server'
import { getCurrentAccount } from '@/lib/auth/admin'
import { db } from '@/lib/db'
import { agentActivity, chatMessages, portfolios, resumes } from '@/lib/db/schema'
import {
  getLibraryBlobUrl,
  inferLibraryDocumentFormat,
  libraryDocumentFormatLabels,
  resolveLibraryDocumentFormat,
  type LibraryDocument,
  type LibraryResponse,
} from '@/lib/library'
import { getPublicPortfolioUrl } from '@/lib/portfolio-origin'
import { getPortfolioTemplateDefinition } from '@/lib/portfolio-templates'
import { ensurePortfolioTemplateSchema } from '@/lib/portfolio-templates-server'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  const current = await getCurrentAccount()
  if (!current.authenticated || !current.account?.id) {
    return NextResponse.json({ error: 'Sign in to view your library.' }, { status: 401 })
  }

  const userId = current.account.id

  try {
    await ensurePortfolioTemplateSchema()

    const [documentRows, portfolioRows, resumeRows] = await Promise.all([
      db
        .select({
          id: agentActivity.id,
          conversationId: agentActivity.conversationId,
          messageId: agentActivity.messageId,
          details: agentActivity.details,
          createdAt: agentActivity.createdAt,
          liveMessageId: chatMessages.id,
        })
        .from(agentActivity)
        .leftJoin(
          chatMessages,
          and(eq(chatMessages.id, agentActivity.messageId), eq(chatMessages.userId, userId)),
        )
        .where(and(eq(agentActivity.userId, userId), eq(agentActivity.eventType, 'document_generated')))
        .orderBy(desc(agentActivity.createdAt))
        .limit(200),
      db
        .select({
          id: portfolios.id,
          slug: portfolios.slug,
          name: portfolios.name,
          title: portfolios.title,
          templateSlug: portfolios.templateSlug,
          location: portfolios.location,
          published: portfolios.published,
          createdAt: portfolios.createdAt,
        })
        .from(portfolios)
        .where(eq(portfolios.ownerUserId, userId))
        .orderBy(desc(portfolios.createdAt)),
      db
        .select({
          id: resumes.id,
          title: resumes.title,
          atsScore: resumes.atsScore,
          createdAt: resumes.createdAt,
          updatedAt: resumes.updatedAt,
        })
        .from(resumes)
        .where(eq(resumes.ownerUserId, userId))
        .orderBy(desc(resumes.updatedAt)),
    ])

    const documents = documentRows.flatMap<LibraryDocument>((row) => {
      const details = row.details ?? {}
      const storedUrl = getLibraryBlobUrl(details.fileUrl)
      const format = resolveLibraryDocumentFormat(details.format)
        ?? inferLibraryDocumentFormat(details.filename, storedUrl)
      if (!format) return []

      const rawFilename = typeof details.filename === 'string' ? details.filename.trim().slice(0, 180) : ''
      const restoreUrl = row.liveMessageId && row.conversationId
        ? `/api/chat/document/${encodeURIComponent(row.conversationId)}/${encodeURIComponent(row.liveMessageId)}`
        : null
      const downloadUrl = restoreUrl ?? storedUrl
      if (!downloadUrl) return []

      return [{
        id: row.id,
        filename: rawFilename || `document.${format}`,
        format,
        formatLabel: libraryDocumentFormatLabels[format],
        downloadUrl,
        createdAt: row.createdAt.toISOString(),
      }]
    })

    const payload: LibraryResponse = {
      documents,
      portfolios: portfolioRows.map((portfolio) => ({
        id: portfolio.id,
        slug: portfolio.slug,
        name: portfolio.name,
        title: portfolio.title,
        templateName: getPortfolioTemplateDefinition(portfolio.templateSlug).name,
        location: portfolio.location,
        published: portfolio.published,
        publicUrl: portfolio.published ? getPublicPortfolioUrl(portfolio.slug, request.url) : null,
        createdAt: portfolio.createdAt.toISOString(),
      })),
      resumes: resumeRows.map((resume) => ({
        id: resume.id,
        title: resume.title,
        atsScore: resume.atsScore,
        createdAt: resume.createdAt.toISOString(),
        updatedAt: resume.updatedAt.toISOString(),
      })),
    }

    return NextResponse.json(payload, { headers: { 'Cache-Control': 'private, no-store' } })
  } catch (error) {
    console.error('Library could not be loaded:', {
      name: error instanceof Error ? error.name : 'UnknownError',
    })
    return NextResponse.json({ error: 'Your library could not be loaded. Please try again.' }, { status: 500 })
  }
}
