import type { ResumeContent } from '@/lib/resume-builder'

export function resumeContactItems(content: ResumeContent): string[] {
  return [content.email, content.phone, content.location, content.linkedin, content.github, content.portfolio]
    .map((item) => item.trim())
    .filter(Boolean)
}

export function resumeBulletLines(...values: string[]): string[] {
  return values
    .flatMap((value) => value.split(/\r?\n/))
    .map((line) => line.replace(/^\s*(?:[-•*·]|\d+[.)])\s+/, '').trim())
    .filter(Boolean)
}

export function resumeSkillList(content: ResumeContent): string[] {
  const seen = new Set<string>()
  const items: string[] = []
  for (const skill of [
    ...content.skills,
    ...content.programmingLanguages,
    ...content.frameworks,
    ...content.tools,
    ...content.softSkills,
  ]) {
    const trimmed = skill.trim()
    const key = trimmed.toLowerCase()
    if (!trimmed || seen.has(key)) continue
    seen.add(key)
    items.push(trimmed)
  }
  return items
}

export function resumeCertificationList(content: ResumeContent): string[] {
  return content.certifications
    .map((item) => [item.name.trim(), item.issuer.trim()].filter(Boolean).join(' · '))
    .filter(Boolean)
}

export function resumeAdditionalGroups(content: ResumeContent): Array<{ label: string; items: string[] }> {
  return [
    { label: 'Languages', items: content.languages },
    { label: 'Awards', items: content.awards },
    { label: 'Achievements', items: content.achievements },
    { label: 'Internships', items: content.internships },
    { label: 'Volunteer experience', items: content.volunteerExperience },
  ].filter((group) => group.items.length > 0)
}

export function resumeEducationMeta(content: ResumeContent, index: number): string {
  const entry = content.education[index]
  if (!entry) return ''
  return [entry.specialization, entry.school, entry.graduationYear || entry.dates, entry.score].filter(Boolean).join(' · ')
}
