import 'server-only'
import { asc } from 'drizzle-orm'
import { db, pool } from '@/lib/db'
import { portfolioTemplates } from '@/lib/db/schema'
import type { PlanCode } from '@/lib/membership-types'
import {
  buildPortfolioTemplateOfferings,
  getPortfolioTemplateDefinition,
  getPlanRequirementLabel,
  isPortfolioTemplateSlug,
  portfolioTemplateDefinitions,
  resolvePortfolioTemplateSlug,
  type PortfolioTemplateOffering,
  type PortfolioTemplateSlug,
} from '@/lib/portfolio-templates'

const schemaState = globalThis as typeof globalThis & { portfolioTemplateSchemaReady?: Promise<void> }

async function applyPortfolioTemplateSchema() {
  await pool.query(`ALTER TABLE candidate_portfolios ADD COLUMN IF NOT EXISTS template_slug text NOT NULL DEFAULT 'editorial'`)
  // Retried portfolio requests carry the same client request id so a network
  // drop never creates a second portfolio for the same submission.
  await pool.query(`ALTER TABLE candidate_portfolios ADD COLUMN IF NOT EXISTS request_id text`)
  await pool.query(`CREATE UNIQUE INDEX IF NOT EXISTS candidate_portfolios_request_idx ON candidate_portfolios (owner_user_id, request_id) WHERE request_id IS NOT NULL`)
  await pool.query(`CREATE TABLE IF NOT EXISTS portfolio_templates (
    slug text PRIMARY KEY,
    name text NOT NULL UNIQUE,
    description text NOT NULL DEFAULT '',
    layout_style text NOT NULL CHECK (layout_style IN ('editorial', 'minimal', 'modern')),
    available_plans jsonb NOT NULL DEFAULT '["FREE", "GO", "PRO", "PREMIUM"]'::jsonb CHECK (jsonb_typeof(available_plans) = 'array'),
    enabled_for_new_portfolios boolean NOT NULL DEFAULT true,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
  )`)

  for (const template of portfolioTemplateDefinitions) {
    await pool.query(
      `INSERT INTO portfolio_templates (slug, name, description, layout_style, available_plans, enabled_for_new_portfolios)
       VALUES ($1, $2, $3, $4, $5::jsonb, $6)
       ON CONFLICT DO NOTHING`,
      [template.slug, template.name, template.description, template.layoutStyle, JSON.stringify(template.availablePlans), template.enabledForNewPortfolios],
    )
  }
}

export function ensurePortfolioTemplateSchema() {
  if (!schemaState.portfolioTemplateSchemaReady) {
    schemaState.portfolioTemplateSchemaReady = applyPortfolioTemplateSchema().catch((error) => {
      schemaState.portfolioTemplateSchemaReady = undefined
      throw error
    })
  }
  return schemaState.portfolioTemplateSchemaReady
}

export async function listPortfolioTemplateOfferings(options: {
  planCode: PlanCode | null
  isAdmin: boolean
}): Promise<PortfolioTemplateOffering[]> {
  await ensurePortfolioTemplateSchema()
  const rows = await db.select().from(portfolioTemplates).orderBy(asc(portfolioTemplates.name))
  const overrides: Record<string, { enabledForNewPortfolios: boolean; availablePlans: string[] }> = {}
  for (const row of rows) {
    if (!isPortfolioTemplateSlug(row.slug)) continue
    overrides[row.slug] = { enabledForNewPortfolios: row.enabledForNewPortfolios, availablePlans: row.availablePlans }
  }
  return buildPortfolioTemplateOfferings(overrides, { planCode: options.planCode ?? 'FREE', isAdmin: options.isAdmin })
}

export async function resolvePortfolioTemplateAccess(
  slugInput: unknown,
  options: { planCode: PlanCode | null; isAdmin: boolean },
): Promise<{
  slug: PortfolioTemplateSlug
  offering: PortfolioTemplateOffering
  allowed: boolean
  unavailableMessage: string | null
}> {
  const slug = resolvePortfolioTemplateSlug(slugInput)
  const offerings = await listPortfolioTemplateOfferings(options)
  const offering = offerings.find((item) => item.slug === slug)
    ?? { ...getPortfolioTemplateDefinition(slug), enabled: true, available: false }
  if (offering.available) return { slug, offering, allowed: true, unavailableMessage: null }

  const message = !offering.enabled
    ? 'The selected portfolio template is not available for new portfolios right now. Choose another template.'
    : `${offering.name} is available on ${getPlanRequirementLabel(offering)}. Upgrade from the Membership dashboard to use it.`
  return { slug, offering, allowed: false, unavailableMessage: message }
}
