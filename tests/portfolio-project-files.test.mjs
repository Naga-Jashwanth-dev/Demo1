import test from 'node:test'
import assert from 'node:assert/strict'
import {
  getPortfolioProjectContentDisposition,
  isAllowedPortfolioProjectFileName,
  sanitizePortfolioProjectFileName,
  validatePortfolioProjectFile,
} from '../lib/portfolio-project-files.ts'
import { buildPortfolioHighlights, toEditablePortfolio } from '../lib/portfolio-edit.ts'

test('allows ZIP archives and code files only', () => {
  assert.equal(isAllowedPortfolioProjectFileName('project.zip'), true)
  assert.equal(isAllowedPortfolioProjectFileName('index.tsx'), true)
  assert.equal(isAllowedPortfolioProjectFileName('README.md'), true)
  assert.equal(isAllowedPortfolioProjectFileName('malware.exe'), false)
  assert.equal(isAllowedPortfolioProjectFileName('no-extension'), false)
})

test('validates ZIP signatures and readable code files', () => {
  const zipBytes = new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00])
  assert.deepEqual(validatePortfolioProjectFile(zipBytes, 'demo.zip'), { extension: 'zip', fileType: 'application/zip' })
  assert.equal(validatePortfolioProjectFile(new Uint8Array([1, 2, 3, 4]), 'demo.zip'), null)
  assert.deepEqual(validatePortfolioProjectFile(new TextEncoder().encode('console.log("hi")'), 'app.js'), { extension: 'js', fileType: 'text/plain' })
  assert.equal(validatePortfolioProjectFile(new Uint8Array([0x00, 0x01, 0x02]), 'app.js'), null)
})

test('sanitizes uploaded project file names and forces attachment downloads', () => {
  assert.equal(sanitizePortfolioProjectFileName('C:\\Users\\me\\project files.zip'), 'project files.zip')
  assert.equal(sanitizePortfolioProjectFileName('../../'), 'project-files.zip')
  const disposition = getPortfolioProjectContentDisposition('my "project".zip')
  assert.match(disposition, /^attachment; filename="my _project_.zip"/)
})

test('round-trips an uploaded project file and clears any project link', () => {
  const filePath = 'portfolio-projects/abc/portfolio-id/file.zip'
  const built = buildPortfolioHighlights([], {
    contacts: [],
    highlights: [
      {
        title: 'Portfolio builder',
        evidence: '',
        link: 'https://ignored.example.com',
        projectId: '11111111-2222-4333-8444-555555555555',
        filePath,
        fileName: 'project.zip',
        fileType: 'application/zip',
        fileSize: 1200,
      },
    ],
    resumeSections: [],
    certifications: [],
  })
  const project = built.find((item) => item.kind === 'highlight')
  assert.equal(project.filePath, filePath)
  assert.equal(project.fileName, 'project.zip')
  assert.equal(project.projectId, '11111111-2222-4333-8444-555555555555')
  assert.equal('link' in project, false)

  const editable = toEditablePortfolio({
    id: 'portfolio-id',
    slug: 'candidate',
    name: 'Arjun Rao',
    title: 'Developer',
    location: null,
    summary: 'Builds web apps.',
    themeColor: '#b85e42',
    experience: [],
    skills: [],
    education: [],
    highlights: built,
    published: true,
  })
  assert.equal(editable.highlights[0].filePath, filePath)
  assert.equal(editable.highlights[0].link, '')
})
