import type { InferSelectModel } from 'drizzle-orm'
import type { portfolios } from '@/lib/db/schema'
import { resolvePortfolioTemplateSlug } from '@/lib/portfolio-templates'
import { PortfolioEditorialTemplate } from '@/components/portfolio-template-editorial'
import { PortfolioModernTemplate } from '@/components/portfolio-template-modern'
import { PortfolioNeuralCoreTemplate } from '@/components/portfolio-template-neural-core'

type Portfolio = InferSelectModel<typeof portfolios>

export function PortfolioTemplate({ profile }: { profile: Portfolio }) {
  const templateSlug = resolvePortfolioTemplateSlug(profile.templateSlug)
  if (templateSlug === 'neural-core') {
    return <PortfolioNeuralCoreTemplate profile={profile} />
  }
  if (templateSlug === 'modern') {
    return <PortfolioModernTemplate profile={profile} />
  }
  return <PortfolioEditorialTemplate profile={profile} />
}
