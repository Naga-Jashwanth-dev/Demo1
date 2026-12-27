export type PortfolioHighlightKind = 'highlight' | 'resume-section' | 'resume-source' | 'contact' | 'certification'

export type PortfolioHighlight = {
  title: string
  evidence: string
  kind?: PortfolioHighlightKind
  link?: string
  links?: string[]
  projectId?: string
  certificateId?: string
  issuer?: string
  issueDate?: string
  filePath?: string
  fileName?: string
  fileType?: string
  fileSize?: number
}

export type EditableContact = { label: string; value: string }
export type EditableExperience = { role: string; company: string; dates: string; description: string }
export type EditableEducation = { degree: string; school: string; dates: string }
export type EditableHighlight = {
  title: string
  evidence: string
  link?: string
  projectId?: string
  filePath?: string
  fileName?: string
  fileType?: string
  fileSize?: number
}
export type EditableResumeSection = { title: string; entries: string[]; links?: string[] }

export type EditableCertification = {
  certificateId: string
  title: string
  issuer: string
  issueDate: string
  filePath?: string
  fileName?: string
  fileType?: string
  fileSize?: number
}

export type EditablePortfolio = {
  id: string
  slug: string
  name: string
  title: string
  location: string
  summary: string
  themeColor: string
  contacts: EditableContact[]
  experience: EditableExperience[]
  education: EditableEducation[]
  skills: string[]
  highlights: EditableHighlight[]
  resumeSections: EditableResumeSection[]
  certifications: EditableCertification[]
  certificationsFromResume: boolean
  published: boolean
}

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const certificationSectionPattern = /^\s*(?:professional\s+|technical\s+)?certifications?\b/i

export function getPortfolioContactHref(label: string, value: string) {
  const normalizedValue = value.trim()
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedValue)) return `mailto:${normalizedValue}`

  const phoneDigits = normalizedValue.replace(/\D/g, '')
  if (/phone|mobile|telephone|tel/i.test(label) && /^\+?[\d\s().-]+$/.test(normalizedValue) && phoneDigits.length >= 7 && phoneDigits.length <= 15) {
    return `tel:${normalizedValue.replace(/[^\d+]/g, '')}`
  }

  const hasHttpScheme = /^https?:\/\//i.test(normalizedValue)
  const isBareWebsite = /^(?:www\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)+(?:[/?#][^\s]*)?$/i.test(normalizedValue)
  if (!hasHttpScheme && !isBareWebsite) return null

  try {
    const url = new URL(hasHttpScheme ? normalizedValue : `https://${normalizedValue}`)
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.toString() : null
  } catch {
    return null
  }
}

export function normalizePortfolioProjectLink(value: unknown) {
  if (typeof value !== 'string') return null
  const raw = value.trim()
  if (!raw) return null

  const hasHttpScheme = /^https?:\/\//i.test(raw)
  const isBareWebsite = /^(?:www\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)+(?:[/?#][^\s]*)?$/i.test(raw)
  if (!hasHttpScheme && !isBareWebsite) return null

  try {
    const url = new URL(hasHttpScheme ? raw : `https://${raw}`)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null
    if (url.username || url.password) return null
    const normalized = url.toString()
    return normalized.length <= 500 ? normalized : null
  } catch {
    return null
  }
}

export function isPortfolioUuid(value: unknown): value is string {
  return typeof value === 'string' && uuidPattern.test(value)
}

export function createPortfolioCertificateId() {
  const cryptoApi = globalThis.crypto
  if (cryptoApi && typeof cryptoApi.randomUUID === 'function') return cryptoApi.randomUUID()

  const bytes = new Uint8Array(16)
  if (cryptoApi && typeof cryptoApi.getRandomValues === 'function') cryptoApi.getRandomValues(bytes)
  else for (let index = 0; index < bytes.length; index += 1) bytes[index] = Math.floor(Math.random() * 256)
  bytes[6] = (bytes[6] & 0x0f) | 0x40
  bytes[8] = (bytes[8] & 0x3f) | 0x80
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}

export function isCertificationSectionTitle(title: string) {
  return certificationSectionPattern.test(title.trim())
}

export function isCertificationResumeSection(section: { title: string }) {
  return isCertificationSectionTitle(section.title)
}

export function splitResumeSectionEntries(evidence: string) {
  return evidence.split('\n').map((entry) => entry.trim()).filter(Boolean)
}

export type PortfolioCertificationInput = {
  title: string
  issuer?: string | null
  issueDate?: string | null
}

export type PortfolioResumeSectionInput = { title: string; entries: string[] }

function normalizeCertificationKey(title: string) {
  return title.trim().toLowerCase().replace(/\s+/g, ' ')
}

export function buildInitialCertifications(
  certifications: PortfolioCertificationInput[],
  resumeSections: PortfolioResumeSectionInput[] = [],
): EditableCertification[] {
  const seenTitles = new Set<string>()
  const result: EditableCertification[] = []

  const add = (entry: PortfolioCertificationInput) => {
    const title = (entry.title ?? '').trim().slice(0, 180)
    if (!title) return
    const key = normalizeCertificationKey(title)
    if (seenTitles.has(key) || result.length >= 50) return
    seenTitles.add(key)
    result.push({
      certificateId: createPortfolioCertificateId(),
      title,
      issuer: (entry.issuer ?? '').trim().slice(0, 180),
      issueDate: (entry.issueDate ?? '').trim().slice(0, 100),
    })
  }

  for (const entry of certifications) add(entry)
  for (const section of resumeSections) {
    if (!isCertificationResumeSection(section)) continue
    for (const entry of section.entries) {
      for (const line of splitResumeSectionEntries(entry)) add({ title: line })
    }
  }

  return result
}

export function getPortfolioCertifications(entries: PortfolioHighlight[]): PortfolioHighlight[] {
  const stored = entries.filter((item) => item.kind === 'certification' && item.title.trim())
  if (stored.length > 0) return stored.slice(0, 50)

  const seenTitles = new Set<string>()
  const migrated: PortfolioHighlight[] = []
  for (const item of entries) {
    if (item.kind !== 'resume-section' || !isCertificationResumeSection(item)) continue
    for (const title of splitResumeSectionEntries(item.evidence)) {
      const cleanTitle = title.trim().slice(0, 180)
      const key = normalizeCertificationKey(cleanTitle)
      if (!cleanTitle || seenTitles.has(key) || migrated.length >= 50) continue
      seenTitles.add(key)
      migrated.push({ title: cleanTitle, evidence: '', kind: 'certification', issuer: '', issueDate: '' })
    }
  }
  return migrated
}

export function buildGeneratedPortfolioHighlights(input: {
  highlights: EditableHighlight[]
  contacts: EditableContact[]
  resumeSections: PortfolioResumeSectionInput[]
  certifications: PortfolioCertificationInput[]
  resumeText: string
}): PortfolioHighlight[] {
  const certifications = buildInitialCertifications(input.certifications, input.resumeSections)
  const resumeSections = input.resumeSections.filter((section) => !isCertificationResumeSection(section))

  return buildPortfolioHighlights(
    [{ title: 'Complete uploaded resume', evidence: input.resumeText, kind: 'resume-source' }],
    {
      contacts: input.contacts,
      highlights: input.highlights,
      resumeSections,
      certifications,
    },
  )
}

type PortfolioRecord = {
  id: string
  slug: string
  name: string
  title: string
  location: string | null
  summary: string
  themeColor: string
  experience: EditableExperience[]
  skills: string[]
  education: EditableEducation[]
  highlights: PortfolioHighlight[]
  published: boolean
}

function toEditableCertification(entry: PortfolioHighlight): EditableCertification {
  const hasFile = Boolean(entry.filePath && entry.fileName && entry.fileType && typeof entry.fileSize === 'number')
  return {
    certificateId: isPortfolioUuid(entry.certificateId) ? entry.certificateId : createPortfolioCertificateId(),
    title: entry.title,
    issuer: entry.issuer ?? '',
    issueDate: entry.issueDate ?? '',
    ...(hasFile
      ? { filePath: entry.filePath, fileName: entry.fileName, fileType: entry.fileType, fileSize: entry.fileSize }
      : {}),
  }
}

export function toEditablePortfolio(source: PortfolioRecord): EditablePortfolio {
  const entries = source.highlights ?? []
  const contacts = entries
    .filter((item) => item.kind === 'contact' && (item.title.trim() || item.evidence.trim()))
    .map((item) => ({ label: item.title, value: item.evidence }))
  const highlights = entries
    .filter((item) => (!item.kind || item.kind === 'highlight') && (item.title.trim() || item.evidence.trim() || item.filePath))
    .map((item) => {
      const hasFile = Boolean(item.filePath && item.fileName && item.fileType && typeof item.fileSize === 'number')
      return {
        title: item.title,
        evidence: item.evidence,
        link: normalizePortfolioProjectLink(item.link) ?? '',
        projectId: isPortfolioUuid(item.projectId) ? item.projectId : createPortfolioCertificateId(),
        ...(hasFile
          ? { filePath: item.filePath, fileName: item.fileName, fileType: item.fileType, fileSize: item.fileSize }
          : {}),
      }
    })

  const resumeSectionsAll = entries
    .filter((item) => item.kind === 'resume-section' && item.title.trim())
    .map((item) => {
      const entries = splitResumeSectionEntries(item.evidence)
      const links = entries.map((_, index) => normalizePortfolioProjectLink(item.links?.[index]) ?? '')
      return {
        title: item.title,
        entries,
        ...(links.some(Boolean) ? { links } : {}),
      }
    })
  const certificationSections = resumeSectionsAll.filter(isCertificationResumeSection)
  const resumeSections = resumeSectionsAll.filter((section) => !isCertificationResumeSection(section))

  const certifications = entries.filter((item) => item.kind === 'certification' && item.title.trim()).map(toEditableCertification)

  let certificationsFromResume = certifications.some((certification) => !certification.filePath)
  for (const section of certificationSections) {
    for (const entry of section.entries) {
      const title = entry.slice(0, 180)
      if (!title || certifications.some((certification) => certification.title.trim().toLowerCase() === title.trim().toLowerCase())) continue
      certifications.push({ certificateId: createPortfolioCertificateId(), title, issuer: '', issueDate: '' })
      certificationsFromResume = true
    }
  }

  return {
    id: source.id,
    slug: source.slug,
    name: source.name,
    title: source.title,
    location: source.location ?? '',
    summary: source.summary,
    themeColor: source.themeColor,
    contacts,
    experience: source.experience ?? [],
    education: source.education ?? [],
    skills: source.skills ?? [],
    highlights,
    resumeSections,
    certifications: certifications.slice(0, 50),
    certificationsFromResume,
    published: source.published,
  }
}

export function buildPortfolioHighlights(
  existing: PortfolioHighlight[],
  input: {
    contacts: EditableContact[]
    highlights: EditableHighlight[]
    resumeSections: EditableResumeSection[]
    certifications: EditableCertification[]
  },
): PortfolioHighlight[] {
  const resumeSources = existing.filter((item) => item.kind === 'resume-source')
  const next: PortfolioHighlight[] = []

  const usedProjectIds = new Set<string>()
  for (const item of input.highlights) {
    const title = item.title.trim()
    const evidence = item.evidence.trim()
    const hasFile = Boolean(item.filePath && item.fileName && item.fileType && typeof item.fileSize === 'number')
    if (!title && !evidence && !hasFile) continue

    let projectId = isPortfolioUuid(item.projectId) ? item.projectId : createPortfolioCertificateId()
    while (usedProjectIds.has(projectId)) projectId = createPortfolioCertificateId()
    usedProjectIds.add(projectId)

    const link = hasFile ? null : normalizePortfolioProjectLink(item.link)
    const entry: PortfolioHighlight = { title, evidence, kind: 'highlight', projectId }
    if (link) entry.link = link
    if (hasFile) {
      entry.filePath = item.filePath
      entry.fileName = item.fileName
      entry.fileType = item.fileType
      entry.fileSize = item.fileSize
    }
    next.push(entry)
  }

  for (const contact of input.contacts) {
    const label = contact.label.trim()
    const value = contact.value.trim()
    if (!label && !value) continue
    next.push({ title: label, evidence: value, kind: 'contact' })
  }

  for (const section of input.resumeSections) {
    const title = section.title.trim()
    if (!title || isCertificationSectionTitle(title)) continue
    const pairs = section.entries
      .map((entry, index) => ({
        entry: entry.trim(),
        link: normalizePortfolioProjectLink(section.links?.[index]) ?? '',
      }))
      .filter((pair) => pair.entry)
    if (pairs.length === 0) continue
    const entries = pairs.map((pair) => pair.entry)
    const links = pairs.map((pair) => pair.link)
    next.push({
      title,
      evidence: entries.join('\n'),
      kind: 'resume-section',
      ...(links.some(Boolean) ? { links } : {}),
    })
  }

  const usedCertificateIds = new Set<string>()
  for (const certification of input.certifications) {
    const title = certification.title.trim()
    if (!title) continue

    let certificateId = isPortfolioUuid(certification.certificateId) ? certification.certificateId : createPortfolioCertificateId()
    while (usedCertificateIds.has(certificateId)) certificateId = createPortfolioCertificateId()
    usedCertificateIds.add(certificateId)

    const entry: PortfolioHighlight = {
      title: title.slice(0, 180),
      evidence: '',
      kind: 'certification',
      certificateId,
      issuer: certification.issuer.trim().slice(0, 180),
      issueDate: certification.issueDate.trim().slice(0, 100),
    }

    if (certification.filePath && certification.fileName && certification.fileType && typeof certification.fileSize === 'number') {
      entry.filePath = certification.filePath
      entry.fileName = certification.fileName
      entry.fileType = certification.fileType
      entry.fileSize = certification.fileSize
    }

    next.push(entry)
  }

  next.push(...resumeSources)
  return next
}
