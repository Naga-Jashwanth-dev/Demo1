import assert from 'node:assert/strict'
import test from 'node:test'
import {
  buildGeneratedPortfolioHighlights,
  buildInitialCertifications,
  getPortfolioCertifications,
} from '../lib/portfolio-edit.ts'

test('stores resume certifications as structured certifications during generation', () => {
  const highlights = buildGeneratedPortfolioHighlights({
    highlights: [{ title: 'Built dashboard', evidence: 'Built a sales dashboard.' }],
    contacts: [{ label: 'Email', value: 'arjun@example.com' }],
    resumeSections: [
      { title: 'Certifications', entries: ['Google Data Analytics'] },
      { title: 'Projects', entries: ['Sales forecast', 'Churn study'] },
    ],
    certifications: [
      { title: 'Google Data Analytics', issuer: 'Google', issueDate: '2024' },
      { title: 'AWS Certified Cloud Practitioner', issuer: 'Amazon Web Services', issueDate: '2025' },
    ],
    resumeText: 'full resume text',
  })

  const certifications = highlights.filter((item) => item.kind === 'certification')
  assert.deepEqual(
    certifications.map((item) => [item.title, item.issuer, item.issueDate]),
    [
      ['Google Data Analytics', 'Google', '2024'],
      ['AWS Certified Cloud Practitioner', 'Amazon Web Services', '2025'],
    ],
  )
  assert.match(certifications[0].certificateId, /^[0-9a-f-]{36}$/i)
  assert.deepEqual(
    highlights.filter((item) => item.kind === 'resume-section').map((item) => item.title),
    ['Projects'],
  )
  assert.equal(highlights.filter((item) => item.kind === 'contact').length, 1)
  assert.equal(highlights.filter((item) => item.kind === 'highlight').length, 1)
  assert.equal(highlights.at(-1).kind, 'resume-source')
  assert.equal(highlights.at(-1).evidence, 'full resume text')
})

test('promotes resume certification entries when the model omits them', () => {
  const highlights = buildGeneratedPortfolioHighlights({
    highlights: [],
    contacts: [],
    resumeSections: [
      { title: 'Technical Certifications', entries: ['Azure Fundamentals\nOracle Java Foundations'] },
    ],
    certifications: [],
    resumeText: 'full resume text',
  })

  const certifications = highlights.filter((item) => item.kind === 'certification')
  assert.deepEqual(
    certifications.map((item) => item.title),
    ['Azure Fundamentals', 'Oracle Java Foundations'],
  )
  assert.equal(highlights.filter((item) => item.kind === 'resume-section').length, 0)
})

test('deduplicates generated certifications case-insensitively', () => {
  const certifications = buildInitialCertifications([
    { title: 'Google Data Analytics', issuer: 'Google', issueDate: '2024' },
    { title: ' google data analytics ', issuer: 'Other', issueDate: '2023' },
    { title: '   ', issuer: '', issueDate: '' },
  ])

  assert.equal(certifications.length, 1)
  assert.equal(certifications[0].title, 'Google Data Analytics')
  assert.equal(certifications[0].issuer, 'Google')
  assert.equal(certifications[0].issueDate, '2024')
})

test('keeps existing portfolios with resume certification sections displaying certifications', () => {
  const entries = [
    { title: 'Certifications', evidence: 'Google Data Analytics\nAWS Certified Cloud Practitioner', kind: 'resume-section' },
    { title: 'Projects', evidence: 'Sales forecast', kind: 'resume-section' },
  ]

  assert.deepEqual(
    getPortfolioCertifications(entries).map((item) => item.title),
    ['Google Data Analytics', 'AWS Certified Cloud Practitioner'],
  )
})
