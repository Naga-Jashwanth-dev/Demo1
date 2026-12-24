import assert from 'node:assert/strict'
import test from 'node:test'
import {
  detectPortfolioCertificateMimeType,
  getPortfolioCertificateContentDisposition,
  getPortfolioCertificateTypeLabel,
  isAllowedPortfolioCertificateFileName,
  portfolioCertificateMaxBytes,
  sanitizePortfolioCertificateFileName,
} from '../lib/portfolio-certificates.ts'
import { createPortfolioCertificatePath, isOwnedPortfolioCertificatePath } from '../lib/portfolio-certificate-path.ts'
import { buildPortfolioHighlights, toEditablePortfolio } from '../lib/portfolio-edit.ts'

const portfolioId = '11111111-2222-4333-8444-555555555555'

test('accepts PDF, DOCX, and image certificate documents up to 4 MiB', () => {
  assert.equal(portfolioCertificateMaxBytes, 4 * 1024 * 1024)
  assert.equal(isAllowedPortfolioCertificateFileName('degree.pdf'), true)
  assert.equal(isAllowedPortfolioCertificateFileName('certificate.DOCX'), true)
  assert.equal(isAllowedPortfolioCertificateFileName('award.jpeg'), true)
  assert.equal(isAllowedPortfolioCertificateFileName('certificate.exe'), false)
  assert.equal(isAllowedPortfolioCertificateFileName('certificate.svg'), false)
})

test('detects certificate document types from bytes instead of trusting extensions', () => {
  assert.equal(detectPortfolioCertificateMimeType(Uint8Array.from([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31]), 'cert.pdf'), 'application/pdf')
  assert.equal(detectPortfolioCertificateMimeType(Uint8Array.from([0xff, 0xd8, 0xff, 0xe0]), 'cert.jpg'), 'image/jpeg')
  assert.equal(detectPortfolioCertificateMimeType(Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), 'cert.png'), 'image/png')
  assert.equal(detectPortfolioCertificateMimeType(Uint8Array.from([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]), 'cert.webp'), 'image/webp')
  assert.equal(
    detectPortfolioCertificateMimeType(Uint8Array.from([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00]), 'cert.docx'),
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  )
  assert.equal(detectPortfolioCertificateMimeType(Uint8Array.from([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00]), 'cert.zip'), null)
  assert.equal(detectPortfolioCertificateMimeType(new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"></svg>'), 'cert.svg'), null)
  assert.equal(detectPortfolioCertificateMimeType(new TextEncoder().encode('<html><script>alert(1)</script></html>'), 'cert.pdf'), null)
})

test('sanitizes certificate file names and sets safe dispositions', () => {
  assert.equal(sanitizePortfolioCertificateFileName('../../etc/passwd'), 'passwd')
  assert.equal(sanitizePortfolioCertificateFileName('..\\..\\degree.pdf'), 'degree.pdf')
  assert.equal(sanitizePortfolioCertificateFileName(''), 'certificate')
  assert.match(getPortfolioCertificateContentDisposition('degree.pdf', 'application/pdf'), /^inline;/)
  assert.match(getPortfolioCertificateContentDisposition('degree.pdf', 'image/png'), /^inline;/)
  assert.match(getPortfolioCertificateContentDisposition('resume.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'), /^attachment;/)
  assert.equal(getPortfolioCertificateTypeLabel('application/pdf'), 'PDF')
  assert.equal(getPortfolioCertificateTypeLabel('image/png'), 'Image')
  assert.equal(getPortfolioCertificateTypeLabel('text/html'), 'Document')
})

test('certificate paths are scoped to the owner and portfolio', () => {
  const path = createPortfolioCertificatePath('user-1', portfolioId, 'application/pdf')
  assert.match(path, new RegExp(`^portfolio-certificates/[\\da-f]{64}/${portfolioId}/[\\da-f-]{36}\\.pdf$`))
  assert.equal(isOwnedPortfolioCertificatePath('user-1', portfolioId, path), true)
  assert.equal(isOwnedPortfolioCertificatePath('user-2', portfolioId, path), false)
  assert.equal(isOwnedPortfolioCertificatePath('user-1', 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee', path), false)
  assert.equal(isOwnedPortfolioCertificatePath('user-1', portfolioId, `${path}/../other.pdf`), false)
})

test('moves resume certification sections into editable certifications', () => {
  const source = {
    id: portfolioId,
    slug: 'candidate',
    name: 'Arjun Rao',
    title: 'Data Analyst',
    location: 'Hyderabad',
    summary: 'Analyst focused on clear reporting.',
    themeColor: '#b85e42',
    experience: [],
    skills: ['SQL'],
    education: [],
    highlights: [
      { title: 'Email', evidence: 'arjun@example.com', kind: 'contact' },
      { title: 'Dashboard', evidence: 'Built a sales dashboard.', kind: 'highlight' },
      { title: 'Certifications', evidence: 'Google Data Analytics\nAWS Certified Cloud Practitioner', kind: 'resume-section' },
      { title: 'Projects', evidence: 'Sales forecast\nChurn study', kind: 'resume-section' },
      { title: 'Complete uploaded resume', evidence: 'raw resume text', kind: 'resume-source' },
    ],
    published: true,
  }

  const editable = toEditablePortfolio(source)
  assert.deepEqual(editable.contacts, [{ label: 'Email', value: 'arjun@example.com' }])
  assert.deepEqual(editable.resumeSections, [{ title: 'Projects', entries: ['Sales forecast', 'Churn study'] }])
  assert.deepEqual(editable.certifications.map((certification) => certification.title), ['Google Data Analytics', 'AWS Certified Cloud Practitioner'])
  assert.equal(editable.certificationsFromResume, true)
  assert.equal(editable.highlights.length, 1)
})

test('keeps stored certificate documents while rebuilding highlights', () => {
  const existing = [
    { title: 'Old highlight', evidence: 'Old', kind: 'highlight' },
    { title: 'Complete uploaded resume', evidence: 'raw resume text', kind: 'resume-source' },
  ]
  const built = buildPortfolioHighlights(existing, {
    contacts: [{ label: 'GitHub', value: 'github.com/arjun' }],
    highlights: [{ title: 'Dashboard', evidence: 'Built a sales dashboard.' }],
    resumeSections: [
      { title: 'Certifications', entries: ['Should be replaced'] },
      { title: 'Projects', entries: ['Sales forecast'] },
    ],
    certifications: [
      {
        certificateId: '22222222-3333-4444-8555-666666666666',
        title: 'Google Data Analytics',
        issuer: 'Google',
        issueDate: '2024',
        filePath: 'portfolio-certificates/abc/def/cert.pdf',
        fileName: 'google.pdf',
        fileType: 'application/pdf',
        fileSize: 1200,
      },
      { certificateId: 'not-a-uuid', title: 'AWS Certified Cloud Practitioner', issuer: '', issueDate: '' },
    ],
  })

  assert.equal(built.filter((item) => item.kind === 'resume-section').length, 1)
  assert.equal(built.find((item) => item.kind === 'resume-section').title, 'Projects')
  const certificates = built.filter((item) => item.kind === 'certification')
  assert.equal(certificates.length, 2)
  assert.equal(certificates[0].certificateId, '22222222-3333-4444-8555-666666666666')
  assert.equal(certificates[0].filePath, 'portfolio-certificates/abc/def/cert.pdf')
  assert.equal(certificates[0].fileName, 'google.pdf')
  assert.match(certificates[1].certificateId, /^[0-9a-f-]{36}$/i)
  assert.equal(certificates[1].filePath, undefined)
  assert.equal(built[built.length - 1].kind, 'resume-source')
})
