import assert from 'node:assert/strict'
import test from 'node:test'
import { finalizePortfolioProfile } from '../lib/portfolio-generation.ts'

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
