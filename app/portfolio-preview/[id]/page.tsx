import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { and, eq } from 'drizzle-orm'
import { ArrowLeft, Eye } from 'lucide-react'
import { PortfolioTemplate } from '@/components/portfolio-template'
import { getAuth } from '@/lib/auth/server'
import { db } from '@/lib/db'
import { portfolios } from '@/lib/db/schema'
import { isPortfolioUuid } from '@/lib/portfolio-edit'
import { ensurePortfolioTemplateSchema } from '@/lib/portfolio-templates-server'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Portfolio preview',
  robots: { index: false, follow: false },
}

type Props = { params: Promise<{ id: string }> }

export default async function PortfolioPreviewPage({ params }: Props) {
  const { id } = await params
  if (!isPortfolioUuid(id)) notFound()

  const sessionResult = await getAuth().getSession()
  const ownerUserId = sessionResult.data?.user?.id
  if (sessionResult.error || !ownerUserId) notFound()

  await ensurePortfolioTemplateSchema()
  const [profile] = await db
    .select()
    .from(portfolios)
    .where(and(eq(portfolios.id, id), eq(portfolios.ownerUserId, ownerUserId)))
    .limit(1)
  if (!profile) notFound()

  const previewProfile = {
    ...profile,
    highlights: profile.highlights.filter((item) => item.kind !== 'resume-source'),
  }

  return (
    <>
      {!profile.published && (
        <div className="portfolio-preview-bar" role="status">
          <span className="portfolio-preview-bar-copy">
            <Eye size={14} aria-hidden="true" /> Draft preview — only you can open this until you publish it.
          </span>
          <Link className="portfolio-preview-bar-link" href="/">
            <ArrowLeft size={13} aria-hidden="true" /> Back to workspace
          </Link>
        </div>
      )}
      <PortfolioTemplate profile={previewProfile} />
    </>
  )
}
