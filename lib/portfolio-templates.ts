export type PortfolioTemplateSlug = 'editorial' | 'modern' | 'neural-core'
export type PortfolioTemplatePlanCode = 'FREE' | 'GO' | 'PRO' | 'PREMIUM'
export type PortfolioTemplateLayoutStyle = 'editorial' | 'minimal' | 'modern'

export type PortfolioTemplateDefinition = {
  slug: PortfolioTemplateSlug
  name: string
  tagline: string
  description: string
  layoutStyle: PortfolioTemplateLayoutStyle
  availablePlans: PortfolioTemplatePlanCode[]
  enabledForNewPortfolios: boolean
  defaultThemeColor: string
}

export type PortfolioTemplateOffering = PortfolioTemplateDefinition & {
  enabled: boolean
  available: boolean
}

type PortfolioTemplateOverride = {
  enabledForNewPortfolios: boolean
  availablePlans: string[]
}

export const defaultPortfolioTemplateSlug: PortfolioTemplateSlug = 'editorial'

export const portfolioTemplateDefinitions: PortfolioTemplateDefinition[] = [
  {
    slug: 'editorial',
    name: 'Editorial',
    tagline: 'Classic',
    description: 'Warm, typography-led layout with a portrait hero, career timeline, and structured sections for every resume detail.',
    layoutStyle: 'editorial',
    availablePlans: ['FREE', 'GO', 'PRO', 'PREMIUM'],
    enabledForNewPortfolios: true,
    defaultThemeColor: '#b85e42',
  },
  {
    slug: 'modern',
    name: 'Modern',
    tagline: 'Clean & Bright',
    description: 'Bright, modern layout with a sticky profile header, skill cards, filterable projects and credentials, an education timeline, and a compose-email contact panel.',
    layoutStyle: 'modern',
    availablePlans: ['GO', 'PRO', 'PREMIUM'],
    enabledForNewPortfolios: true,
    defaultThemeColor: '#b85e42',
  },
  {
    slug: 'neural-core',
    name: 'Neural Core',
    tagline: '3D Interactive',
    description: 'Dark, space-themed 3D portfolio with a rotating neural core, filterable projects, searchable credentials, skills tabs, and a contact panel.',
    layoutStyle: 'modern',
    availablePlans: ['PRO', 'PREMIUM'],
    enabledForNewPortfolios: true,
    defaultThemeColor: '#7b6cff',
  },
]

const planCodes: PortfolioTemplatePlanCode[] = ['FREE', 'GO', 'PRO', 'PREMIUM']

export function isPortfolioTemplateSlug(value: unknown): value is PortfolioTemplateSlug {
  return typeof value === 'string' && portfolioTemplateDefinitions.some((template) => template.slug === value)
}

export function resolvePortfolioTemplateSlug(value: unknown): PortfolioTemplateSlug {
  return isPortfolioTemplateSlug(value) ? value : defaultPortfolioTemplateSlug
}

export function getPortfolioTemplateDefinition(slug: unknown): PortfolioTemplateDefinition {
  const resolved = resolvePortfolioTemplateSlug(slug)
  return portfolioTemplateDefinitions.find((template) => template.slug === resolved) ?? portfolioTemplateDefinitions[portfolioTemplateDefinitions.length - 1]
}

export function getPortfolioTemplateDefaultColor(slug: unknown): string {
  return getPortfolioTemplateDefinition(slug).defaultThemeColor
}

export function normalizeTemplatePlanCodes(values: string[]): PortfolioTemplatePlanCode[] {
  const unique = new Set(values)
  return planCodes.filter((code) => unique.has(code))
}

export function isPortfolioTemplateAvailableForPlan(
  template: Pick<PortfolioTemplateDefinition, 'availablePlans'>,
  options: { planCode: PortfolioTemplatePlanCode | null; isAdmin: boolean },
) {
  if (options.isAdmin) return true
  return Boolean(options.planCode && template.availablePlans.includes(options.planCode))
}

export function buildPortfolioTemplateOfferings(
  overrides: Record<string, PortfolioTemplateOverride>,
  options: { planCode: PortfolioTemplatePlanCode | null; isAdmin: boolean },
): PortfolioTemplateOffering[] {
  return portfolioTemplateDefinitions.map((definition) => {
    const override = overrides[definition.slug]
    const availablePlans = override ? normalizeTemplatePlanCodes(override.availablePlans) : definition.availablePlans
    const enabled = override ? override.enabledForNewPortfolios : definition.enabledForNewPortfolios
    return {
      ...definition,
      availablePlans,
      enabled,
      available: enabled && isPortfolioTemplateAvailableForPlan({ availablePlans }, options),
    }
  })
}

export function getPlanRequirementLabel(template: Pick<PortfolioTemplateDefinition, 'availablePlans'>) {
  if (template.availablePlans.length === 0) return 'a higher membership plan'
  if (template.availablePlans.length === 1) return `the ${template.availablePlans[0]} plan`
  const leading = template.availablePlans.slice(0, -1).join(', ')
  return `the ${leading} and ${template.availablePlans[template.availablePlans.length - 1]} plans`
}
