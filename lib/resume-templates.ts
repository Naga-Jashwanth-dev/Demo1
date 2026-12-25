import { z } from 'zod'
import type { PlanCode } from '@/lib/membership-types'

export const resumeTemplateIds = ['classic', 'modern', 'fresher', 'consultant', 'ats'] as const
export type ResumeTemplateId = typeof resumeTemplateIds[number]

export type ResumeTemplateDefinition = {
  id: ResumeTemplateId
  name: string
  description: string
  availablePlans: PlanCode[]
  enabledForNewResumes: boolean
  generationGuidance: string
}

export type ResumeTemplateOverride = {
  name: string
  description: string
  availablePlans: string[]
  enabledForNewResumes: boolean
  generationGuidance: string
}

export type ResumeTemplateOffering = ResumeTemplateDefinition & {
  enabled: boolean
  available: boolean
}

export const defaultResumeTemplateId: ResumeTemplateId = 'modern'

export const resumeTemplateSchema = z.enum(resumeTemplateIds)

const allPlans: PlanCode[] = ['FREE', 'GO', 'PRO', 'PREMIUM']
const planCodes: PlanCode[] = ['FREE', 'GO', 'PRO', 'PREMIUM']

export const resumeTemplateDefinitions: ResumeTemplateDefinition[] = [
  {
    id: 'classic',
    name: 'Classic Professional',
    description: 'Timeless, structured layout',
    availablePlans: allPlans,
    enabledForNewResumes: true,
    generationGuidance: 'Use a formal, chronological structure with one focused summary paragraph and three to four achievement lines per role.',
  },
  {
    id: 'modern',
    name: 'Modern Minimal',
    description: 'Clean, contemporary style',
    availablePlans: allPlans,
    enabledForNewResumes: true,
    generationGuidance: 'Keep the summary concise, lead each role with impact, and group skills into short, scannable terms.',
  },
  {
    id: 'fresher',
    name: 'Fresher Professional',
    description: 'Simple format for early careers',
    availablePlans: allPlans,
    enabledForNewResumes: true,
    generationGuidance: 'Lead with education, projects and internships, keep the summary to two or three sentences, and highlight transferable skills.',
  },
  {
    id: 'consultant',
    name: 'Business Consultant',
    description: 'Dark sidebar with contact, education and expertise',
    availablePlans: allPlans,
    enabledForNewResumes: true,
    generationGuidance: 'The layout renders contact details, education and short expertise terms in a dark sidebar, and the profile summary plus work experience in the main column. Keep the summary to three to five sentences, keep each education entry compact (degree, institution, year), keep the expertise list to short terms (at most eight), and write each role as a paragraph of two to four sentences.',
  },
  {
    id: 'ats',
    name: 'ATS Professional',
    description: 'Monochrome ATS layout with a centred header',
    availablePlans: allPlans,
    enabledForNewResumes: true,
    generationGuidance: 'The layout renders a centred header, an About Me paragraph, an Area of Expertise grid of short phrases, Professional Experience and Education with date ranges, then Additional Information. Return each experience description as newline-separated achievement bullets, keep expertise terms short and keyword-focused, and keep the summary to three or four sentences.',
  },
]

export function isResumeTemplateId(value: unknown): value is ResumeTemplateId {
  return typeof value === 'string' && (resumeTemplateIds as readonly string[]).includes(value)
}

export function resolveResumeTemplateId(value: unknown): ResumeTemplateId {
  return isResumeTemplateId(value) ? value : defaultResumeTemplateId
}

export function getResumeTemplateDefinition(value: unknown): ResumeTemplateDefinition {
  const id = resolveResumeTemplateId(value)
  return resumeTemplateDefinitions.find((template) => template.id === id) ?? resumeTemplateDefinitions[0]
}

export function normalizeResumeTemplatePlanCodes(values: string[]): PlanCode[] {
  const unique = new Set(values)
  return planCodes.filter((code) => unique.has(code))
}

export function isResumeTemplateAvailableForPlan(
  template: Pick<ResumeTemplateDefinition, 'availablePlans'>,
  options: { planCode: PlanCode | null; isAdmin: boolean },
) {
  if (options.isAdmin) return true
  return Boolean(options.planCode && template.availablePlans.includes(options.planCode))
}

export function buildResumeTemplateOfferings(
  options: { planCode: PlanCode | null; isAdmin: boolean },
  overrides: Record<string, ResumeTemplateOverride> = {},
): ResumeTemplateOffering[] {
  return resumeTemplateDefinitions.map((definition) => {
    const override = overrides[definition.id]
    const availablePlans = override ? normalizeResumeTemplatePlanCodes(override.availablePlans) : definition.availablePlans
    const enabled = override ? override.enabledForNewResumes : definition.enabledForNewResumes
    return {
      ...definition,
      name: override?.name.trim() || definition.name,
      description: override ? override.description : definition.description,
      generationGuidance: override?.generationGuidance.trim() || definition.generationGuidance,
      availablePlans,
      enabledForNewResumes: enabled,
      enabled,
      available: enabled && isResumeTemplateAvailableForPlan({ availablePlans }, options),
    }
  })
}

export function getResumeTemplatePlanLabel(template: Pick<ResumeTemplateDefinition, 'availablePlans'>) {
  if (template.availablePlans.length === 0) return 'a higher membership plan'
  if (template.availablePlans.length === 1) return `the ${template.availablePlans[0]} plan`
  const leading = template.availablePlans.slice(0, -1).join(', ')
  return `the ${leading} and ${template.availablePlans[template.availablePlans.length - 1]} plans`
}

export function getResumeTemplateUnavailableMessage(template: ResumeTemplateDefinition) {
  return `${template.name} template is available on ${getResumeTemplatePlanLabel(template)}. Choose a template included with your membership or upgrade from the Membership dashboard.`
}
