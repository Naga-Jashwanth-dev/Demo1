import assert from 'node:assert/strict'
import test from 'node:test'
import {
  buildResumeFallbackDraft,
  buildResumeFallbackProfile,
  derivePortfolioFallbackFields,
} from '../lib/portfolio-generation.ts'
import { parsePortfolioRequestId } from '../lib/portfolio-request-id.ts'

const sampleResume = `BONA ANNA
Software Engineer
Bengaluru, Karnataka, India
bona.anna@example.com | +91 98765 43210 | linkedin.com/in/bonaanna | github.com/bonaanna

SUMMARY
Software engineer with 4 years of experience building web applications and data pipelines.

TECHNICAL SKILLS
Languages: JavaScript, TypeScript, Python
Frameworks: React, Node.js, Express
Tools: Docker, Git, AWS

WORK EXPERIENCE
Software Engineer
Acme Technologies, Bengaluru | Jan 2022 - Present
• Built and maintained customer dashboards used by 12,000 monthly users
• Reduced API response times by 40% through query optimization
Junior Developer
Beta Solutions Pvt Ltd | Jun 2020 - Dec 2021
• Developed internal tools with React and Node.js

EDUCATION
B.Tech in Computer Science
Visvesvaraya Technological University, 2016 - 2020

CERTIFICATIONS
AWS Certified Cloud Practitioner, Amazon Web Services, 2023
Microsoft Certified: Azure Fundamentals - Microsoft (2022)

PROJECTS
Personal Portfolio Builder
• Created a resume-to-portfolio generator with Next.js
• Added PDF export support

LANGUAGES
English, Hindi, Telugu

ACHIEVEMENTS
• Won first prize in the college hackathon`

test('builds a complete portfolio profile from resume text without any AI provider', () => {
  const profile = buildResumeFallbackProfile(sampleResume)

  assert.equal(profile.name, 'BONA ANNA')
  assert.equal(profile.title, 'Software Engineer')
  assert.equal(profile.location, 'Bengaluru, Karnataka, India')
  assert.match(profile.summary, /Software engineer with 4 years/)

  assert.deepEqual(profile.contactLinks.map((link) => link.label).sort(), ['Email', 'GitHub', 'LinkedIn', 'Phone'])
  assert.equal(profile.contactLinks.find((link) => link.label === 'Email').value, 'bona.anna@example.com')
  assert.equal(profile.contactLinks.find((link) => link.label === 'Phone').value, '+91 98765 43210')

  assert.ok(profile.skills.includes('JavaScript'))
  assert.ok(profile.skills.includes('React'))
  assert.ok(profile.skills.includes('Docker'))
  assert.ok(!profile.skills.includes('Languages'))

  assert.equal(profile.experience.length, 2)
  assert.equal(profile.experience[0].role, 'Software Engineer')
  assert.match(profile.experience[0].company, /Acme Technologies/)
  assert.equal(profile.experience[0].dates, 'Jan 2022 - Present')
  assert.match(profile.experience[0].description, /customer dashboards/)
  assert.equal(profile.experience[1].role, 'Junior Developer')
  assert.equal(profile.experience[1].dates, 'Jun 2020 - Dec 2021')

  assert.equal(profile.education.length, 1)
  assert.equal(profile.education[0].degree, 'B.Tech in Computer Science')
  assert.match(profile.education[0].school, /Visvesvaraya Technological University/)
  assert.equal(profile.education[0].dates, '2016 - 2020')

  assert.equal(profile.certifications.length, 2)
  assert.equal(profile.certifications[0].title, 'AWS Certified Cloud Practitioner')
  assert.equal(profile.certifications[0].issuer, 'Amazon Web Services')
  assert.equal(profile.certifications[0].issueDate, '2023')
  assert.equal(profile.certifications[1].title, 'Microsoft Certified: Azure Fundamentals')
  assert.equal(profile.certifications[1].issuer, 'Microsoft')
  assert.equal(profile.certifications[1].issueDate, '2022')

  assert.deepEqual(profile.additionalSections.map((section) => section.title), ['Projects', 'Languages'])
  assert.match(profile.additionalSections[0].entries[0], /Personal Portfolio Builder/)
  assert.deepEqual(profile.additionalSections[1].entries, ['English, Hindi, Telugu'])

  assert.ok(profile.highlights.some((highlight) => /customer dashboards/.test(highlight.evidence)))
  assert.ok(profile.highlights.some((highlight) => /hackathon/.test(highlight.evidence)))
})

test('falls back to usable defaults when the resume has no recognizable sections', () => {
  const profile = buildResumeFallbackProfile('12345\njust plain unlabeled resume content that is long enough to pass validation checks')

  assert.ok(profile.name.length > 0)
  assert.ok(profile.title.length > 0)
  assert.ok(profile.summary.length > 0)
  assert.ok(profile.additionalSections.some((section) => section.entries.length > 0))
})

test('derives safe name, title, and summary from an email when no name line exists', () => {
  const fields = derivePortfolioFallbackFields('bona.anna@example.com\nExperienced professional with a background in operations.')

  assert.equal(fields.name, 'Bona Anna')
  assert.equal(fields.title, 'Professional')
  assert.ok(fields.summary.length > 0)
})

test('keeps long resumes within the stored and prompt-safe limits', () => {
  const hugeResume = `Jane Doe\nSoftware Engineer\n\nSKILLS\n${Array.from({ length: 4000 }, (_, index) => `Skill${index}`).join(', ')}`
  const draft = buildResumeFallbackDraft(hugeResume)
  const profile = buildResumeFallbackProfile(hugeResume)

  assert.ok(draft.skills.length <= 120)
  assert.ok(profile.skills.length <= 200)
  assert.ok(profile.experience.every((entry) => entry.description.length <= 1400))
  assert.ok(profile.summary.length <= 900)
})

test('accepts only well-formed portfolio request ids', () => {
  assert.equal(parsePortfolioRequestId('b0f1b4a2-7c3a-4d0e-9a1b-2c3d4e5f6a7b'), 'b0f1b4a2-7c3a-4d0e-9a1b-2c3d4e5f6a7b')
  assert.equal(parsePortfolioRequestId('req-m1abc2-xyz987654'), 'req-m1abc2-xyz987654')
  assert.equal(parsePortfolioRequestId('short'), null)
  assert.equal(parsePortfolioRequestId('has spaces in it'), null)
  assert.equal(parsePortfolioRequestId(''), null)
  assert.equal(parsePortfolioRequestId(null), null)
})
