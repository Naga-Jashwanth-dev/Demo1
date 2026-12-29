import assert from 'node:assert/strict'
import test from 'node:test'
import { buildFeedbackEmail, escapeHtml, FEEDBACK_CATEGORIES, FEEDBACK_FAQS, feedbackSubmissionSchema } from '../lib/feedback.ts'

test('accepts a valid feedback submission and trims fields', () => {
  const result = feedbackSubmissionSchema.safeParse({
    category: 'bug',
    rating: 4,
    name: '  Asha  ',
    email: ' asha@example.com ',
    message: '  The resume builder lost my draft after refresh.  ',
    page: '/dashboard',
  })

  assert.equal(result.success, true)
  assert.equal(result.data.name, 'Asha')
  assert.equal(result.data.email, 'asha@example.com')
  assert.equal(result.data.message, 'The resume builder lost my draft after refresh.')
  assert.equal(result.data.rating, 4)
})

test('rejects short messages, invalid categories, invalid emails, and out-of-range ratings', () => {
  const base = { category: 'general', message: 'This feedback is long enough.' }

  assert.equal(feedbackSubmissionSchema.safeParse({ ...base, message: 'too short' }).success, false)
  assert.equal(feedbackSubmissionSchema.safeParse({ ...base, message: 'x'.repeat(2001) }).success, false)
  assert.equal(feedbackSubmissionSchema.safeParse({ ...base, category: 'unknown' }).success, false)
  assert.equal(feedbackSubmissionSchema.safeParse({ ...base, email: 'not-an-email' }).success, false)
  assert.equal(feedbackSubmissionSchema.safeParse({ ...base, rating: 6 }).success, false)
  assert.equal(feedbackSubmissionSchema.safeParse({ ...base, rating: 0 }).success, false)
})

test('allows anonymous submissions without optional fields', () => {
  const result = feedbackSubmissionSchema.safeParse({ category: 'compliment', message: 'Loved the portfolio templates!' })
  assert.equal(result.success, true)
  assert.equal(result.data.name, '')
  assert.equal(result.data.email, '')
  assert.equal(result.data.rating, undefined)
})

test('builds an admin email with escaped HTML and a safe single-line subject', () => {
  const { subject, html, text, replyEmail } = buildFeedbackEmail({
    category: 'feature',
    rating: 5,
    name: 'Asha\r\nBcc: attacker@example.com',
    email: 'asha@example.com',
    message: '<script>alert("x")</script> please add dark mode & more templates',
    page: '/dashboard',
    accountEmail: 'asha@example.com',
    userId: 'user-1',
    submittedAt: new Date('2026-12-29T10:15:00Z'),
  })

  assert.equal(replyEmail, 'asha@example.com')
  assert.ok(!subject.includes('\n') && !subject.includes('\r'))
  assert.ok(subject.startsWith('[Feedback · Feature request]'))
  assert.ok(html.includes('&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;'))
  assert.ok(!html.includes('<script>alert'))
  assert.ok(html.includes('5 / 5'))
  assert.ok(text.includes('2026-12-29 10:15:00 UTC'))
})

test('falls back to the account email when no reply email is provided', () => {
  const { replyEmail, subject } = buildFeedbackEmail({
    category: 'support',
    name: '',
    email: '',
    message: 'I need help with my membership plan.',
    accountEmail: 'member@example.com',
    accountName: 'Member Name',
  })

  assert.equal(replyEmail, 'member@example.com')
  assert.ok(subject.includes('Member Name'))
})

test('escapes HTML special characters', () => {
  assert.equal(escapeHtml('<a href="x">&\'</a>'), '&lt;a href=&quot;x&quot;&gt;&amp;&#39;&lt;/a&gt;')
})

test('ships categories and FAQs for the feedback panel', () => {
  assert.equal(FEEDBACK_CATEGORIES.length, 5)
  assert.ok(FEEDBACK_CATEGORIES.some((category) => category.id === 'bug'))
  assert.ok(FEEDBACK_FAQS.length >= 6)
  assert.ok(FEEDBACK_FAQS.some((faq) => faq.answer.includes('infinitycoders1@gmail.com')))
})
