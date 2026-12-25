import test from 'node:test'
import assert from 'node:assert/strict'
import {
  buildPortfolioHighlights,
  normalizePortfolioProjectLink,
  toEditablePortfolio,
} from '../lib/portfolio-edit.ts'

test('normalizes safe project links and rejects unsafe schemes', () => {
  assert.equal(normalizePortfolioProjectLink('https://my-project.vercel.app'), 'https://my-project.vercel.app/')
  assert.equal(normalizePortfolioProjectLink('my-project.vercel.app/demo'), 'https://my-project.vercel.app/demo')
  assert.equal(normalizePortfolioProjectLink('javascript:alert(1)'), null)
  assert.equal(normalizePortfolioProjectLink('data:text/html,hi'), null)
  assert.equal(normalizePortfolioProjectLink('https://user:pass@example.com'), null)
  assert.equal(normalizePortfolioProjectLink('   '), null)
})

test('stores a separate link for each project and resume section entry', () => {
  const built = buildPortfolioHighlights([], {
    contacts: [],
    highlights: [
      { title: 'Portfolio builder', evidence: 'Built a portfolio generator.', link: 'https://builder.example.com' },
      { title: 'Chat app', evidence: 'Realtime messaging.', link: 'not a url' },
    ],
    resumeSections: [
      {
        title: 'Projects',
        entries: ['Weather dashboard', 'Expense tracker'],
        links: ['expense-tracker.example.com', ''],
      },
    ],
    certifications: [],
  })

  const highlightEntries = built.filter((item) => item.kind === 'highlight')
  assert.equal(highlightEntries[0].link, 'https://builder.example.com/')
  assert.equal('link' in highlightEntries[1], false)

  const section = built.find((item) => item.kind === 'resume-section')
  assert.equal(section.evidence, 'Weather dashboard\nExpense tracker')
  assert.deepEqual(section.links, ['https://expense-tracker.example.com/', ''])
})

test('round-trips project links into editable portfolio data', () => {
  const editable = toEditablePortfolio({
    id: '11111111-2222-4333-8444-555555555555',
    slug: 'candidate',
    name: 'Arjun Rao',
    title: 'Developer',
    location: 'Hyderabad',
    summary: 'Builds web apps.',
    themeColor: '#b85e42',
    experience: [],
    skills: [],
    education: [],
    highlights: [
      { title: 'Dashboard', evidence: 'Sales dashboard.', kind: 'highlight', link: 'https://dashboard.example.com' },
      { title: 'Projects', evidence: 'Weather app\nChat app', kind: 'resume-section', links: ['', 'https://chat.example.com'] },
    ],
    published: true,
  })

  assert.equal(editable.highlights[0].link, 'https://dashboard.example.com/')
  assert.deepEqual(editable.resumeSections[0].links, ['', 'https://chat.example.com/'])
})
