import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { PortfolioTemplate } from '@/components/portfolio-template'
import { db } from '@/lib/db'
import { portfolios } from '@/lib/db/schema'
import { productionPortfolioOrigin } from '@/lib/portfolio-origin'
import { ensurePortfolioTemplateSchema } from '@/lib/portfolio-templates-server'
import { and, eq } from 'drizzle-orm'

export const dynamic = 'force-dynamic'

type Props = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const [profile] = await db
    .select({ name: portfolios.name, title: portfolios.title })
    .from(portfolios)
    .where(and(eq(portfolios.slug, slug), eq(portfolios.published, true)))
    .limit(1)
  return profile
    ? {
        title: `${profile.name} — Portfolio`,
        description: profile.title,
        alternates: { canonical: `/${encodeURIComponent(slug)}` },
        openGraph: {
          title: `${profile.name} — Portfolio`,
          description: profile.title,
          url: `${productionPortfolioOrigin}/${encodeURIComponent(slug)}`,
          type: 'profile',
        },
      }
    : { title: 'Portfolio not found' }
}

export default async function PortfolioPage({ params }: Props) {
  await ensurePortfolioTemplateSchema()
  const { slug } = await params
  const [profile] = await db.select().from(portfolios).where(eq(portfolios.slug, slug)).limit(1)
  if (!profile?.published) notFound()

  const publicProfile = {
    ...profile,
    highlights: profile.highlights.filter((item) => item.kind !== 'resume-source'),
  }

  return <PortfolioTemplate profile={publicProfile} />
}
