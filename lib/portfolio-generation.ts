import { z } from 'zod'

// Strict JSON-schema providers require every property to be listed in `required`,
// so generated portfolios must not rely on Zod defaults or optional fields here.
export const portfolioProfileSchema = z.object({
  name: z.string().min(1).max(100),
  title: z.string().min(1).max(140),
  location: z.string().max(100),
  summary: z.string().min(1).max(900),
  contactLinks: z.array(z.object({ label: z.string().min(1).max(100), value: z.string().min(1).max(400) })).max(40),
  experience: z.array(z.object({ role: z.string().max(180), company: z.string().max(180), dates: z.string().max(100), description: z.string().max(1400) })).max(100),
  skills: z.array(z.string().max(100)).max(200),
  education: z.array(z.object({ degree: z.string().max(180), school: z.string().max(180), dates: z.string().max(100) })).max(100),
  highlights: z.array(z.object({ title: z.string().max(180), evidence: z.string().max(1400) })).max(100),
  certifications: z.array(z.object({
    title: z.string().max(180),
    issuer: z.string().max(180),
    issueDate: z.string().max(100),
  })).max(50),
  additionalSections: z.array(z.object({
    title: z.string().min(1).max(100),
    entries: z.array(z.string().min(1).max(1200)).min(1).max(100),
  })).max(100),
})

// Strict structured-output providers validate these constraints server-side and
// reject an otherwise usable answer when a resume has more entries than a limit.
// Generation uses the unconstrained draft schema, then clamps and validates locally.
export const portfolioProfileDraftSchema = z.object({
  name: z.string(),
  title: z.string(),
  location: z.string(),
  summary: z.string(),
  contactLinks: z.array(z.object({ label: z.string(), value: z.string() })),
  experience: z.array(z.object({
    role: z.string(),
    company: z.string(),
    dates: z.string(),
    description: z.string(),
  })),
  skills: z.array(z.string()),
  education: z.array(z.object({ degree: z.string(), school: z.string(), dates: z.string() })),
  highlights: z.array(z.object({ title: z.string(), evidence: z.string() })),
  certifications: z.array(z.object({ title: z.string(), issuer: z.string(), issueDate: z.string() })),
  additionalSections: z.array(z.object({ title: z.string(), entries: z.array(z.string()) })),
})

// Generation runs as two smaller structured calls in parallel so a full resume
// is written by the models at roughly half the latency of one long answer.
export const portfolioIdentityDraftSchema = z.object({
  name: z.string(),
  title: z.string(),
  location: z.string(),
  summary: z.string(),
  contactLinks: z.array(z.object({ label: z.string(), value: z.string() })),
  skills: z.array(z.string()),
  education: z.array(z.object({ degree: z.string(), school: z.string(), dates: z.string() })),
  certifications: z.array(z.object({ title: z.string(), issuer: z.string(), issueDate: z.string() })),
})

export const portfolioCareerDraftSchema = z.object({
  experience: z.array(z.object({ role: z.string(), company: z.string(), dates: z.string(), description: z.string() })),
  highlights: z.array(z.object({ title: z.string(), evidence: z.string() })),
  additionalSections: z.array(z.object({ title: z.string(), entries: z.array(z.string()) })),
})

export type PortfolioProfileDraft = z.infer<typeof portfolioProfileDraftSchema>
export type PortfolioIdentityDraft = z.infer<typeof portfolioIdentityDraftSchema>
export type PortfolioCareerDraft = z.infer<typeof portfolioCareerDraftSchema>
export type PortfolioProfile = z.infer<typeof portfolioProfileSchema>

export type PortfolioProfileFallbacks = {
  name?: string
  title?: string
  summary?: string
}

export function mergePortfolioDrafts(identity: PortfolioIdentityDraft, career: PortfolioCareerDraft): PortfolioProfileDraft {
  return {
    name: identity.name,
    title: identity.title,
    location: identity.location,
    summary: identity.summary,
    contactLinks: identity.contactLinks,
    skills: identity.skills,
    education: identity.education,
    certifications: identity.certifications,
    experience: career.experience,
    highlights: career.highlights,
    additionalSections: career.additionalSections,
  }
}

export function deriveResumeFallbackName(resumeText: string) {
  for (const line of resumeText.split('\n').slice(0, 12)) {
    const candidate = line.replace(/^[^\p{L}\p{N}]+/u, '').trim()
    if (candidate.length > 1 && candidate.length <= 80 && /^[\p{L}][\p{L}\p{M} .'’-]*$/u.test(candidate)) return candidate
  }
  return ''
}

function clampText(value: string, maxLength: number) {
  const trimmed = value.trim()
  return trimmed.length <= maxLength ? trimmed : trimmed.slice(0, maxLength).trimEnd()
}

export function finalizePortfolioProfile(
  draft: z.infer<typeof portfolioProfileDraftSchema>,
  fallbacks: PortfolioProfileFallbacks = {},
): PortfolioProfile {
  const profile = {
    name: clampText(draft.name, 100) || clampText(fallbacks.name ?? '', 100),
    title: clampText(draft.title, 140) || clampText(fallbacks.title ?? '', 140),
    location: clampText(draft.location, 100),
    summary: clampText(draft.summary, 900) || clampText(fallbacks.summary ?? '', 900),
    contactLinks: draft.contactLinks
      .map((link) => ({ label: clampText(link.label, 100), value: clampText(link.value, 400) }))
      .filter((link) => link.label && link.value)
      .slice(0, 40),
    experience: draft.experience
      .map((entry) => ({
        role: clampText(entry.role, 180),
        company: clampText(entry.company, 180),
        dates: clampText(entry.dates, 100),
        description: clampText(entry.description, 1400),
      }))
      .filter((entry) => entry.role || entry.company || entry.description)
      .slice(0, 100),
    skills: draft.skills
      .map((skill) => clampText(skill, 100))
      .filter(Boolean)
      .slice(0, 200),
    education: draft.education
      .map((entry) => ({
        degree: clampText(entry.degree, 180),
        school: clampText(entry.school, 180),
        dates: clampText(entry.dates, 100),
      }))
      .filter((entry) => entry.degree || entry.school)
      .slice(0, 100),
    highlights: draft.highlights
      .map((highlight) => ({
        title: clampText(highlight.title, 180),
        evidence: clampText(highlight.evidence, 1400),
      }))
      .filter((highlight) => highlight.title || highlight.evidence)
      .slice(0, 100),
    certifications: draft.certifications
      .map((certification) => ({
        title: clampText(certification.title, 180),
        issuer: clampText(certification.issuer, 180),
        issueDate: clampText(certification.issueDate, 100),
      }))
      .filter((certification) => certification.title)
      .slice(0, 50),
    additionalSections: draft.additionalSections
      .map((section) => ({
        title: clampText(section.title, 100),
        entries: section.entries
          .map((entry) => clampText(entry, 1200))
          .filter(Boolean)
          .slice(0, 100),
      }))
      .filter((section) => section.title && section.entries.length > 0)
      .slice(0, 100),
  }

  const parsed = portfolioProfileSchema.safeParse(profile)
  if (!parsed.success) throw new Error('Generated JSON does not match the expected schema.')
  return parsed.data
}
