import assert from 'node:assert/strict'
import test from 'node:test'
import {
  deriveResumeFallbackName,
  finalizePortfolioProfile,
  mergePortfolioDrafts,
} from '../lib/portfolio-generation.ts'

const baseDraft = {
  name: 'Jane Doe',
  title: 'Software Engineer',
  location: 'Pune, India',
  summary: 'Software engineer building web applications.',
  contactLinks: [{ label: 'Email', value: 'jane@example.com' }],
  experience: [{ role: 'Software Engineer', company: 'Acme', dates: '2021-2024', description: 'Built web apps.' }],
  skills: ['React', 'Node.js'],
  education: [{ degree: 'B.S. Computer Science', school: 'State University', dates: '2021' }],
  highlights: [{ title: 'Built web apps', evidence: 'Shipped React applications at Acme.' }],
  certifications: [{ title: 'AWS Certified', issuer: 'Amazon', issueDate: '2023' }],
  additionalSections: [{ title: 'Projects', entries: ['Portfolio builder'] }],
}

test('keeps a valid portfolio profile intact', () => {
  const profile = finalizePortfolioProfile(baseDraft)
  assert.equal(profile.name, 'Jane Doe')
  assert.deepEqual(profile.skills, ['React', 'Node.js'])
})

test('clamps oversized lists and text instead of rejecting the generation', () => {
  const profile = finalizePortfolioProfile({
    ...baseDraft,
    summary: 'x'.repeat(1200),
    skills: Array.from({ length: 250 }, (_, index) => `Skill ${index + 1}`),
    additionalSections: [{ title: 'Projects', entries: Array.from({ length: 140 }, (_, index) => `Project ${index + 1}`) }],
  })
  assert.equal(profile.summary.length, 900)
  assert.equal(profile.skills.length, 200)
  assert.equal(profile.additionalSections[0].entries.length, 100)
})

test('drops empty links, sections, entries, and certifications', () => {
  const profile = finalizePortfolioProfile({
    ...baseDraft,
    contactLinks: [{ label: 'Email', value: 'jane@example.com' }, { label: 'Phone', value: '  ' }],
    certifications: [{ title: ' ', issuer: 'Amazon', issueDate: '2023' }, { title: 'AWS Certified', issuer: '', issueDate: '' }],
    additionalSections: [{ title: 'Empty', entries: ['', '   '] }, { title: 'Awards', entries: ['Dean list', ''] }],
    experience: [{ role: '', company: '', dates: '', description: '   ' }],
  })
  assert.deepEqual(profile.contactLinks, [{ label: 'Email', value: 'jane@example.com' }])
  assert.deepEqual(profile.certifications, [{ title: 'AWS Certified', issuer: '', issueDate: '' }])
  assert.deepEqual(profile.additionalSections, [{ title: 'Awards', entries: ['Dean list'] }])
  assert.deepEqual(profile.experience, [])
})

test('rejects a draft with no usable name, title, or summary', () => {
  assert.throws(
    () => finalizePortfolioProfile({ ...baseDraft, summary: ' ' }),
    /does not match the expected schema/,
  )
})

test('merges the parallel identity and career drafts into one complete profile', () => {
  const merged = mergePortfolioDrafts(
    {
      name: 'Jane Doe',
      title: 'Software Engineer',
      location: 'Pune, India',
      summary: 'Software engineer building web applications.',
      contactLinks: [{ label: 'Email', value: 'jane@example.com' }],
      skills: ['React', 'Node.js'],
      education: [{ degree: 'B.S. Computer Science', school: 'State University', dates: '2021' }],
      certifications: [{ title: 'AWS Certified', issuer: 'Amazon', issueDate: '2023' }],
    },
    {
      experience: [{ role: 'Software Engineer', company: 'Acme', dates: '2021-2024', description: 'Built web apps.' }],
      highlights: [{ title: 'Built web apps', evidence: 'Shipped React applications at Acme.' }],
      additionalSections: [{ title: 'Projects', entries: ['Portfolio builder'] }],
    },
  )
  const profile = finalizePortfolioProfile(merged)
  assert.equal(profile.name, 'Jane Doe')
  assert.equal(profile.experience[0].company, 'Acme')
  assert.equal(profile.highlights[0].title, 'Built web apps')
  assert.equal(profile.additionalSections[0].title, 'Projects')
  assert.equal(profile.certifications[0].title, 'AWS Certified')
})

test('fills blank name, title, and summary from resume fallbacks instead of failing the generation', () => {
  const profile = finalizePortfolioProfile(
    { ...baseDraft, name: ' ', title: '', summary: '' },
    {
      name: 'Jane Doe',
      title: 'Software Engineer',
      summary: 'Software engineer building web applications.',
    },
  )
  assert.equal(profile.name, 'Jane Doe')
  assert.equal(profile.title, 'Software Engineer')
  assert.equal(profile.summary, 'Software engineer building web applications.')
})

test('derives a fallback name from the first name-like resume line', () => {
  assert.equal(deriveResumeFallbackName('Jane Doe\nPune, India\nExperience'), 'Jane Doe')
  assert.equal(deriveResumeFallbackName('• 12345\n  • Jane A. Doe  '), 'Jane A. Doe')
  assert.equal(deriveResumeFallbackName('email@example.com\n+91 98765 43210'), '')
})
