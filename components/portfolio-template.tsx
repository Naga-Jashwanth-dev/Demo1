import type { InferSelectModel } from 'drizzle-orm'
import type { portfolios } from '@/lib/db/schema'
import { resolvePortfolioTemplateSlug } from '@/lib/portfolio-templates'
import { PortfolioEditorialTemplate } from '@/components/portfolio-template-editorial'
import { PortfolioNeuralCoreTemplate } from '@/components/portfolio-template-neural-core'

type Portfolio = InferSelectModel<typeof portfolios>

export function PortfolioTemplate({ profile }: { profile: Portfolio }) {
  if (resolvePortfolioTemplateSlug(profile.templateSlug) === 'neural-core') {
    return <PortfolioNeuralCoreTemplate profile={profile} />
  }
  return <PortfolioEditorialTemplate profile={profile} />
}
