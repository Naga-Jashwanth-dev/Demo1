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

// ---------------------------------------------------------------------------
// Deterministic resume fallback
//
// Portfolio creation must not depend on an AI provider being reachable. When
// every provider fails (rate limits, outages, blocked networks, malformed
// structured output), this parser turns the extracted resume text into the
// same profile shape so the portfolio is still created and can be edited later.
// ---------------------------------------------------------------------------

type ResumeFallbackSectionKind =
  | 'summary'
  | 'experience'
  | 'education'
  | 'skills'
  | 'projects'
  | 'certifications'
  | 'achievements'
  | 'languages'
  | 'publications'
  | 'volunteer'
  | 'interests'
  | 'references'
  | 'other'

type ResumeFallbackBlock = {
  kind: ResumeFallbackSectionKind
  title: string
  lines: string[]
}

const resumeSectionLabels: Record<Exclude<ResumeFallbackSectionKind, 'other'>, string[]> = {
  summary: ['summary', 'professional summary', 'career summary', 'profile', 'professional profile', 'career profile', 'objective', 'career objective', 'about', 'about me'],
  experience: ['experience', 'work experience', 'professional experience', 'relevant experience', 'employment history', 'work history', 'career history', 'employment', 'internship', 'internships', 'industrial experience'],
  education: ['education', 'academics', 'academic background', 'academic qualifications', 'educational qualifications', 'qualifications', 'education and training', 'educational details'],
  skills: ['skills', 'technical skills', 'core skills', 'key skills', 'professional skills', 'skills and tools', 'skills and technologies', 'technical proficiencies', 'technologies', 'tech stack', 'competencies', 'core competencies', 'areas of expertise'],
  projects: ['projects', 'personal projects', 'academic projects', 'key projects', 'selected projects', 'project experience', 'major projects'],
  certifications: ['certifications', 'certification', 'licenses', 'licences', 'certifications and licenses', 'certifications and licences', 'courses', 'training', 'trainings', 'training and certifications'],
  achievements: ['achievements', 'awards', 'honors', 'honours', 'accomplishments', 'awards and honors', 'awards and honours', 'achievements and awards', 'achievements and accomplishments'],
  languages: ['languages', 'language proficiency', 'languages known'],
  publications: ['publications', 'research', 'papers', 'research papers', 'patents'],
  volunteer: ['volunteer', 'volunteer experience', 'volunteering', 'community involvement', 'community service'],
  interests: ['interests', 'hobbies', 'activities', 'extracurricular activities', 'extra curricular activities'],
  references: ['references', 'referees'],
}

const resumeSectionKindByLabel = new Map<string, ResumeFallbackSectionKind>()
for (const [kind, labels] of Object.entries(resumeSectionLabels) as Array<[Exclude<ResumeFallbackSectionKind, 'other'>, string[]]>) {
  for (const label of labels) resumeSectionKindByLabel.set(label, kind)
}

const resumeBulletPattern = /^\s*(?:[•▪‣◦*·●○►▶➢➤✓✔]|[-–—](?=\s)|\d{1,2}[.)](?=\s))\s*/
const resumeMonthSource = '(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)'
const resumeDateTokenSource = `(?:${resumeMonthSource}\\.?,?\\s*\\d{4}|\\b(?:19|20)\\d{2})`
const resumeDateRangeRegex = new RegExp(`${resumeDateTokenSource}\\s*(?:[-–—]|to|until)\\s*(?:${resumeDateTokenSource}|present|current|now|ongoing)`, 'i')
const resumeSingleDateRegex = new RegExp(resumeDateTokenSource, 'i')
const resumeSingleDateRegexGlobal = new RegExp(resumeDateTokenSource, 'gi')
const resumeRoleKeywordPattern = /\b(?:engineer|developer|designer|manager|analyst|consultant|architect|scientist|specialist|coordinator|administrator|accountant|writer|marketer|teacher|professor|student|intern|researcher|technician|nurse|doctor|lawyer|advisor|strategist|executive|director|lead|programmer|trainee|associate|officer|fresher)\b/i
const resumeEmailRegex = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g
const resumeUrlRegex = /(?:https?:\/\/|www\.)[^\s,;()<>"']+|(?:linkedin|github|gitlab|behance|dribbble|medium|twitter|x)\.com\/[^\s,;()<>"']+|[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+\.(?:com|net|org|io|dev|me|in|ai|co|tech|app|site|xyz)\/[^\s,;()<>"']*/gi

function isResumeBullet(line: string) {
  return resumeBulletPattern.test(line)
}

function stripResumeBullet(line: string) {
  return line.replace(resumeBulletPattern, '').trim()
}

function normalizeResumeLabel(value: string) {
  return value.toLowerCase().replace(/[^a-z& ]+/g, ' ').replace(/\s+/g, ' ').trim()
}

function titleCaseResumeLabel(value: string) {
  const cleaned = value.replace(/^[\s•▪‣◦*·●\-–—]+/, '').replace(/[:：]\s*$/, '').trim()
  if (!cleaned) return ''
  return cleaned.split(/\s+/).map((word) => {
    const letters = word.replace(/[^A-Za-z]/g, '')
    if (letters.length > 1 && letters === letters.toUpperCase()) return word
    if (letters.length <= 1) return word
    return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()
  }).join(' ')
}

function looksLikeResumePersonName(line: string) {
  const cleaned = stripResumeBullet(line).replace(/^[^\p{L}\p{N}]+/u, '').replace(/\s+/g, ' ').trim()
  if (cleaned.length < 2 || cleaned.length > 60) return ''
  if (/[@\d]/.test(cleaned)) return ''
  if (/\b(?:resume|curriculum vitae|bio-?data|profile|summary|contact)\b/i.test(cleaned)) return ''
  if (resumeSectionKindByLabel.has(normalizeResumeLabel(cleaned))) return ''
  if (resumeRoleKeywordPattern.test(cleaned)) return ''
  if (cleaned.split(' ').length > 6) return ''
  if (!/^[\p{L}][\p{L}\p{M}.'’-]*(?:\s+[\p{L}][\p{L}\p{M}.'’-]*)*$/u.test(cleaned)) return ''
  return cleaned
}

function detectResumeSectionHeading(line: string, allowUnknown: boolean): { kind: ResumeFallbackSectionKind; title: string } | null {
  const trimmed = line.trim()
  // "Languages: JavaScript, Python" is an inline field, not a section heading.
  if (/^[^:]{2,48}:\s*\S/.test(trimmed)) return null
  const stripped = stripResumeBullet(trimmed).replace(/[:：]\s*$/, '').trim()
  if (stripped.length < 2 || stripped.length > 48) return null
  if (!/[A-Za-z]/.test(stripped) || /[@\d]/.test(stripped)) return null
  const words = stripped.split(/\s+/)
  if (words.length > 6) return null
  const known = resumeSectionKindByLabel.get(normalizeResumeLabel(stripped))
  if (known) return { kind: known, title: titleCaseResumeLabel(stripped) }
  if (!allowUnknown || looksLikeResumePersonName(stripped)) return null
  if (/[,.|/]/.test(stripped) || resumeRoleKeywordPattern.test(stripped)) return null
  const letters = stripped.replace(/[^A-Za-z]/g, '')
  const isAllCaps = letters.length >= 4 && letters === letters.toUpperCase()
  const isColonLabel = /[:：]\s*$/.test(trimmed) && words.length <= 4
  if (!isAllCaps && !isColonLabel) return null
  return { kind: 'other', title: titleCaseResumeLabel(stripped) }
}

function splitResumeIntoBlocks(lines: string[]) {
  const preface: string[] = []
  const blocks: ResumeFallbackBlock[] = []
  let current: ResumeFallbackBlock | null = null

  for (const raw of lines) {
    const line = raw.trim()
    if (!line) continue
    const allowUnknown = current ? current.kind === 'other' : preface.length > 0
    const heading = detectResumeSectionHeading(line, allowUnknown)
    if (heading) {
      current = { ...heading, lines: [] }
      blocks.push(current)
      continue
    }
    if (current) current.lines.push(line)
    else preface.push(line)
  }

  return { preface, blocks }
}

function pushUniqueContact(items: Array<{ label: string; value: string }>, seen: Set<string>, label: string, value: string) {
  const cleaned = value.replace(/[.,;:]+$/, '').trim()
  if (!cleaned || cleaned.length > 400) return
  const key = `${label}:${cleaned.toLowerCase()}`
  if (seen.has(key)) return
  seen.add(key)
  items.push({ label, value: cleaned })
}

function extractResumeContactLinks(text: string) {
  const links: Array<{ label: string; value: string }> = []
  const seen = new Set<string>()

  for (const match of text.matchAll(resumeEmailRegex)) {
    pushUniqueContact(links, seen, 'Email', match[0])
    if (links.length >= 10) break
  }

  const withoutEmails = text.replace(resumeEmailRegex, ' ')
  for (const match of withoutEmails.matchAll(resumeUrlRegex)) {
    const raw = match[0].replace(/[.,;:]+$/, '').trim()
    if (!raw) continue
    const lower = raw.toLowerCase()
    const label = lower.includes('linkedin.') ? 'LinkedIn'
      : lower.includes('github.') ? 'GitHub'
        : lower.includes('gitlab.') ? 'GitLab'
          : 'Website'
    pushUniqueContact(links, seen, label, raw)
    if (links.length >= 25) break
  }

  for (const match of withoutEmails.matchAll(/\+?\d[\d\s().-]{7,18}\d/g)) {
    const raw = match[0].trim()
    const digits = raw.replace(/\D/g, '')
    if (digits.length < 8 || digits.length > 15) continue
    if (resumeDateRangeRegex.test(raw)) continue
    const hasFormatting = raw.startsWith('+') || /[().\s-]/.test(raw)
    if (!hasFormatting) continue
    if (digits.length < 10 && !raw.startsWith('+')) continue
    pushUniqueContact(links, seen, 'Phone', raw)
    if (links.length >= 30) break
  }

  return links.slice(0, 40)
}

function detectResumeName(preface: string[]) {
  for (const line of preface.slice(0, 6)) {
    const candidate = looksLikeResumePersonName(line)
    if (candidate) return candidate
  }
  return ''
}

function detectResumeLocation(preface: string[]) {
  const locationPattern = /^[A-Z][\p{L}.'-]+(?:\s+[\p{L}.'-]+){0,3}(?:,\s*[A-Z][\p{L}.'-]+(?:\s+[\p{L}.'-]+){0,3}){1,2}$/u
  for (const line of preface.slice(0, 8)) {
    const candidate = stripResumeBullet(line).replace(/\s+/g, ' ').trim()
    if (candidate.length < 3 || candidate.length > 100) continue
    if (looksLikeResumePersonName(candidate)) continue
    if (locationPattern.test(candidate)) return candidate
  }
  return ''
}

function extractResumeDates(text: string) {
  return (text.match(resumeDateRangeRegex)?.[0] ?? text.match(resumeSingleDateRegex)?.[0] ?? '').trim()
}

function cleanResumeHeaderLines(headers: string[]) {
  return headers
    .map((header) => header
      .replace(resumeDateRangeRegex, ' ')
      .replace(resumeSingleDateRegexGlobal, ' ')
      .replace(/\s{2,}/g, ' ')
      .replace(/^[|,;•·:\-–—\s]+|[|,;•·:\-–—\s]+$/g, '')
      .trim())
    .filter(Boolean)
}

function groupResumeEntries(lines: string[]) {
  const entries: Array<{ headers: string[]; bullets: string[] }> = []
  let current: { headers: string[]; bullets: string[] } | null = null

  for (const raw of lines) {
    const line = raw.trim()
    if (!line) continue
    if (isResumeBullet(line)) {
      if (!current) {
        current = { headers: [], bullets: [] }
        entries.push(current)
      }
      current.bullets.push(stripResumeBullet(line))
      continue
    }
    const lastHeader = current && current.headers.length > 0 ? current.headers[current.headers.length - 1] : ''
    const startsNewEntry = !current
      || current.bullets.length > 0
      || current.headers.length >= 2
      || resumeDateRangeRegex.test(lastHeader)
      || resumeSingleDateRegex.test(lastHeader)
    if (!current || startsNewEntry) {
      current = { headers: [line], bullets: [] }
      entries.push(current)
    } else {
      current.headers.push(line)
    }
  }

  return entries
}

function buildResumeExperience(lines: string[]) {
  const items: Array<{ role: string; company: string; dates: string; description: string }> = []
  for (const entry of groupResumeEntries(lines)) {
    const dates = extractResumeDates(entry.headers.join(' | '))
    const headers = cleanResumeHeaderLines(entry.headers)
    let role = ''
    let company = ''
    if (headers.length >= 2) {
      role = headers[0]
      company = headers.slice(1).join(', ')
    } else if (headers.length === 1) {
      const line = headers[0]
      const split = line.match(/^(.+?)\s+(?:at|@)\s+(.+)$/i)
        ?? line.match(/^(.+?)\s+[-–—|]\s+(.+)$/)
        ?? line.match(/^(.+?),\s+(.+)$/)
      if (split) {
        role = split[1]
        company = split[2]
      } else {
        role = line
      }
    }
    const description = entry.bullets.join('\n').trim()
    if (!role && !company && !description) continue
    items.push({
      role: role.trim().slice(0, 180),
      company: company.trim().slice(0, 180),
      dates: dates.slice(0, 100),
      description: description.slice(0, 1400),
    })
  }
  return items.slice(0, 30)
}

function buildResumeEducation(lines: string[]) {
  const items: Array<{ degree: string; school: string; dates: string }> = []
  const degreePattern = /\b(?:b\.?\s?tech|b\.?\s?e\b|b\.?\s?s\b|b\.?\s?sc|b\.?\s?com|b\.?\s?a\b|bachelor|master|m\.?\s?tech|m\.?\s?s\b|m\.?\s?sc|m\.?\s?com|m\.?\s?a\b|mba|bca|mca|ph\.?\s?d|diploma|doctor|associate|high school|higher secondary|secondary|intermediate|12th|10th|graduation)\b/i
  const schoolPattern = /\b(?:university|college|institute|school|academy|polytechnic|iit|nit|iiit|bits)\b/i

  for (const entry of groupResumeEntries(lines)) {
    const dates = extractResumeDates(entry.headers.join(' | '))
    const headers = cleanResumeHeaderLines(entry.headers)
    const degreeLine = headers.find((line) => degreePattern.test(line))
    const schoolLine = headers.find((line) => schoolPattern.test(line) && line !== degreeLine)
    const degree = degreeLine ?? headers[0] ?? ''
    const school = schoolLine ?? headers.find((line) => line !== degree) ?? ''
    if (!degree && !school) continue
    items.push({
      degree: degree.trim().slice(0, 180),
      school: school.trim().slice(0, 180),
      dates: dates.slice(0, 100),
    })
  }
  return items.slice(0, 20)
}

function splitResumeSkillList(value: string) {
  return value
    .split(/[,;|•·\t]+|\s{2,}/)
    .map((skill) => skill.replace(/^[-–—*]\s*/, '').trim())
    .filter((skill) => {
      if (skill.length < 2 || skill.length > 60) return false
      if (!/\p{L}/u.test(skill)) return false
      if (/^(?:and|etc)$/i.test(skill)) return false
      if (skill.split(' ').length > 1 && /^[A-Z &/+#.-]{14,}$/.test(skill)) return false
      return true
    })
}

function buildResumeSkills(blocks: ResumeFallbackBlock[], lines: string[]) {
  const collected: string[] = []
  const addLine = (line: string) => {
    const stripped = stripResumeBullet(line)
    if (!stripped) return
    const inline = stripped.match(/^(?:technical |core |key |professional |programming |software )?skills?\s*[:\-–]\s*(.+)$/i)
    const source = inline ? inline[1] : stripped
    const labeled = source.match(/^([A-Za-z /&+#.-]{2,30}):\s*(.+)$/)
    const list = labeled ? labeled[2] : source
    collected.push(...splitResumeSkillList(list))
  }

  for (const block of blocks) {
    if (block.kind !== 'skills') continue
    for (const line of block.lines) addLine(line)
  }
  for (const line of lines) {
    if (/^skills?\s*[:\-–]/i.test(stripResumeBullet(line))) addLine(line)
  }

  const seen = new Set<string>()
  return collected.filter((skill) => {
    const key = skill.toLowerCase()
    if (seen.has(key)) return false
    seen.add(key)
    return true
  }).slice(0, 120)
}

function buildResumeCertifications(lines: string[]) {
  const items: Array<{ title: string; issuer: string; issueDate: string }> = []
  const seen = new Set<string>()
  const entries = lines
    .flatMap((line) => stripResumeBullet(line).split(/\s*[;•]\s*/))
    .map((entry) => entry.trim())
    .filter(Boolean)

  for (const entry of entries) {
    const dateMatch = entry.match(/(?:\b(?:(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.?\s+)?\b(?:19|20)\d{2}\b)/i)
    const issueDate = dateMatch?.[0]?.trim() ?? ''
    const withoutDate = (dateMatch ? entry.replace(dateMatch[0], ' ') : entry)
      .replace(/\(\s*\)/g, ' ')
      .replace(/\s{2,}/g, ' ')
      .replace(/^[\s,|–—-]+|[\s,|–—-]+$/g, '')
      .trim()
    const parts = withoutDate
      .split(/\s*(?:\||\s[-–—]\s|,|\sby\s|\sfrom\s)\s*/i)
      .map((part) => part.replace(/^[\s,|–—()-]+|[\s,|–—()-]+$/g, '').trim())
      .filter(Boolean)
    const title = parts[0] ?? ''
    const issuer = parts.slice(1).find((part) => !/^\d+$/.test(part)) ?? ''
    if (!title) continue
    const key = title.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    items.push({
      title: title.slice(0, 180),
      issuer: issuer.slice(0, 180),
      issueDate: issueDate.slice(0, 100),
    })
  }

  return items.slice(0, 30)
}

function buildResumeHighlights(blocks: ResumeFallbackBlock[]) {
  const candidates: string[] = []
  for (const block of blocks) {
    if (!['experience', 'projects', 'achievements', 'summary'].includes(block.kind)) continue
    for (const line of block.lines) {
      if (isResumeBullet(line)) candidates.push(stripResumeBullet(line))
      else if (block.kind === 'achievements') candidates.push(line)
    }
  }
  const seen = new Set<string>()
  const highlights: Array<{ title: string; evidence: string }> = []
  for (const candidate of candidates) {
    const text = candidate.replace(/\s+/g, ' ').trim()
    if (text.length < 20 || text.length > 600) continue
    const key = text.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    highlights.push({
      title: text.length > 96 ? `${text.slice(0, 96).trimEnd()}…` : text,
      evidence: text.slice(0, 1400),
    })
    if (highlights.length >= 8) break
  }
  return highlights
}

function buildResumeSectionEntries(lines: string[]) {
  const entries: string[] = []
  if (!lines.some(isResumeBullet)) {
    for (const line of lines) {
      const cleaned = line.replace(/^[\s\-–—*•]+/, '').trim()
      if (cleaned) entries.push(cleaned)
    }
  } else {
    for (const group of groupResumeEntries(lines)) {
      const header = group.headers.join(' — ').trim()
      const bullets = group.bullets.map((bullet) => bullet.replace(/[.;]+$/, '')).join('. ').trim()
      const combined = [header, bullets].filter(Boolean).join(': ').trim()
      if (combined) entries.push(combined)
    }
  }
  const seen = new Set<string>()
  return entries.filter((entry) => {
    const key = entry.toLowerCase()
    if (key.length < 2 || seen.has(key)) return false
    seen.add(key)
    return true
  })
}

const resumeAdditionalSectionTitles: Partial<Record<ResumeFallbackSectionKind, string>> = {
  projects: 'Projects',
  languages: 'Languages',
  publications: 'Publications',
  volunteer: 'Volunteer Experience',
  interests: 'Interests',
  references: 'References',
}

function buildResumeAdditionalSections(blocks: ResumeFallbackBlock[]) {
  const sections: Array<{ title: string; entries: string[] }> = []
  for (const block of blocks) {
    if (!['projects', 'languages', 'publications', 'volunteer', 'interests', 'references', 'other'].includes(block.kind)) continue
    const title = (resumeAdditionalSectionTitles[block.kind] ?? block.title).trim().slice(0, 100)
    const entries = buildResumeSectionEntries(block.lines)
    if (!title || entries.length === 0) continue
    const existing = sections.find((section) => section.title.toLowerCase() === title.toLowerCase())
    if (existing) existing.entries.push(...entries)
    else sections.push({ title, entries })
  }
  return sections.slice(0, 30).map((section) => ({
    title: section.title,
    entries: Array.from(new Set(section.entries.map((entry) => entry.slice(0, 1200)))).slice(0, 100),
  }))
}

function buildResumeChunkSection(lines: string[]) {
  const seen = new Set<string>()
  const entries: string[] = []
  for (const line of lines) {
    const cleaned = stripResumeBullet(line).replace(/\s+/g, ' ').trim()
    if (cleaned.length < 2 || cleaned.length > 1200) continue
    if (/[@]/.test(cleaned) || /^(?:https?:\/\/|www\.)/i.test(cleaned)) continue
    const key = cleaned.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    entries.push(cleaned)
    if (entries.length >= 40) break
  }
  return entries
}

function prettifyResumeEmailName(email: string) {
  const local = email.split('@')[0] ?? ''
  const words = local.split(/[._\-\d]+/).map((word) => word.trim()).filter((word) => word.length > 1)
  if (words.length === 0) return ''
  return words.map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join(' ').slice(0, 100)
}

function composeResumeFallbackSummary(name: string, title: string, skills: string[]) {
  const topSkills = skills.slice(0, 5).join(', ')
  if (!name || name === 'Portfolio Owner') {
    return `Portfolio generated from an uploaded resume${topSkills ? ` covering ${topSkills}` : ''}.`
  }
  return `${name} — ${title}${topSkills ? `. Skilled in ${topSkills}` : ''}.`
}

function normalizeResumeText(resumeText: string) {
  return resumeText.replace(/\u0000/g, '').replace(/\r\n?/g, '\n').trim()
}

export function derivePortfolioFallbackFields(resumeText: string, options: { fallbackName?: string } = {}) {
  const text = normalizeResumeText(resumeText)
  const lines = text.split('\n').map((line) => line.trim())
  const { preface, blocks } = splitResumeIntoBlocks(lines)
  const email = text.match(resumeEmailRegex)?.[0] ?? ''
  const accountName = (options.fallbackName ?? '').replace(/\s+/g, ' ').trim().slice(0, 100)
  const name = (detectResumeName(preface)
    || (email ? prettifyResumeEmailName(email) : '')
    || accountName
    || 'Portfolio Owner').slice(0, 100)

  const experience = buildResumeExperience(blocks.filter((block) => block.kind === 'experience').flatMap((block) => block.lines))
  const skills = buildResumeSkills(blocks, lines)
  const titleFromResume = experience.find((entry) => entry.role)?.role
    || lines.map(stripResumeBullet).find((line) => (
      line.length >= 3
      && line.length <= 120
      && line.split(/\s+/).length <= 12
      && resumeRoleKeywordPattern.test(line)
      && !/@/.test(line)
    ))
    || ''
  const title = (titleFromResume || 'Professional').replace(/\s+/g, ' ').trim().slice(0, 140)

  const summaryBlock = blocks.find((block) => block.kind === 'summary')
  const summaryFromBlock = summaryBlock ? summaryBlock.lines.join(' ').replace(/\s+/g, ' ').trim() : ''
  const summaryFromExperience = experience.find((entry) => entry.description)?.description.split('\n')[0]?.trim() ?? ''
  const summary = (summaryFromBlock || summaryFromExperience || composeResumeFallbackSummary(name, title, skills)).slice(0, 900)

  return { name, title, summary }
}

export function buildResumeFallbackDraft(resumeText: string): PortfolioProfileDraft {
  const text = normalizeResumeText(resumeText)
  const lines = text.split('\n').map((line) => line.trim())
  const { preface, blocks } = splitResumeIntoBlocks(lines)
  const experience = buildResumeExperience(blocks.filter((block) => block.kind === 'experience').flatMap((block) => block.lines))
  const education = buildResumeEducation(blocks.filter((block) => block.kind === 'education').flatMap((block) => block.lines))
  const skills = buildResumeSkills(blocks, lines)
  const certifications = buildResumeCertifications(blocks.filter((block) => block.kind === 'certifications').flatMap((block) => block.lines))
  const highlights = buildResumeHighlights(blocks)
  const additionalSections = buildResumeAdditionalSections(blocks)
  const summaryBlock = blocks.find((block) => block.kind === 'summary')
  const summary = summaryBlock ? summaryBlock.lines.join(' ').replace(/\s+/g, ' ').trim() : ''

  const hasStructuredContent = experience.length > 0
    || education.length > 0
    || skills.length > 0
    || certifications.length > 0
    || highlights.length > 0
    || additionalSections.length > 0
  if (!hasStructuredContent) {
    const resumeEntries = buildResumeChunkSection(lines)
    if (resumeEntries.length > 0) additionalSections.push({ title: 'Resume', entries: resumeEntries })
  }

  return {
    name: detectResumeName(preface),
    title: experience.find((entry) => entry.role)?.role ?? '',
    location: detectResumeLocation(preface),
    summary,
    contactLinks: extractResumeContactLinks(text),
    experience,
    skills,
    education,
    highlights,
    certifications,
    additionalSections,
  }
}

export function buildResumeFallbackProfile(resumeText: string, options: { fallbackName?: string } = {}): PortfolioProfile {
  const draft = buildResumeFallbackDraft(resumeText)
  const fields = derivePortfolioFallbackFields(resumeText, options)
  return finalizePortfolioProfile({
    ...draft,
    name: draft.name || fields.name,
    title: draft.title || fields.title,
    summary: draft.summary || fields.summary,
  }, fields)
}
