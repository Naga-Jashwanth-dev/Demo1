import { z } from 'zod'

export const FEEDBACK_INBOX_EMAIL = 'infinitycoders1@gmail.com'
export const FEEDBACK_MESSAGE_MIN_LENGTH = 10
export const FEEDBACK_MESSAGE_MAX_LENGTH = 2000
export const FEEDBACK_NAME_MAX_LENGTH = 80
export const FEEDBACK_EMAIL_MAX_LENGTH = 254
export const FEEDBACK_PAGE_MAX_LENGTH = 300

export const FEEDBACK_CATEGORIES = [
  { id: 'general', label: 'General feedback', description: 'Share a thought about the workspace overall.' },
  { id: 'bug', label: 'Bug report', description: 'Something broke or did not work as expected.' },
  { id: 'feature', label: 'Feature request', description: 'Suggest a new tool, template, or improvement.' },
  { id: 'support', label: 'Support request', description: 'Get help with your account, plan, or a tool.' },
  { id: 'compliment', label: 'Compliment', description: 'Tell us what you loved using.' },
] as const

export type FeedbackCategoryId = (typeof FEEDBACK_CATEGORIES)[number]['id']

const feedbackCategoryIds = FEEDBACK_CATEGORIES.map((category) => category.id) as [
  FeedbackCategoryId,
  ...FeedbackCategoryId[],
]

export function feedbackCategoryLabel(category: string) {
  return FEEDBACK_CATEGORIES.find((option) => option.id === category)?.label ?? 'General feedback'
}

export const FEEDBACK_FAQS = [
  {
    question: 'Where does my feedback go?',
    answer:
      'Every submission is emailed directly to the admin inbox at infinitycoders1@gmail.com and saved for the Infinity Coders AI team to review.',
  },
  {
    question: 'How quickly will I hear back?',
    answer:
      'We review feedback regularly. If you include an email address for a reply, the team will get back to you there when they need more details or have an update.',
  },
  {
    question: 'What should I include in a bug report?',
    answer:
      'Tell us which section you were using (for example Resume Builder or Portfolio Builder), what you expected to happen, and what happened instead. The exact wording of any error message helps us reproduce it faster.',
  },
  {
    question: 'Can I ask for a new feature or template?',
    answer:
      'Yes. Choose Feature request and describe the problem you want solved and how you imagine it working. We read every idea when planning future updates.',
  },
  {
    question: 'Will my feedback be shown publicly?',
    answer:
      'No. Feedback stays private to the Infinity Coders AI administrators. It is never published on your portfolio, shared with other members, or shown anywhere else.',
  },
  {
    question: 'Do I have to share my name or email?',
    answer:
      'No. Both fields are optional. If you are signed in, your account email may be attached so the team can follow up about your message.',
  },
  {
    question: 'How do I get urgent account help?',
    answer:
      'For account or membership issues that cannot wait, contact an administrator directly from the Administrators section of the dashboard.',
  },
  {
    question: 'What is INFINITY CODERS AI?',
    answer:
      'It is a workspace that brings AI chat, resume building, portfolio building, app building, images, and more together in one place.',
  },
] as const

export function escapeHtml(value: string) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

const emailAddressSchema = z.email()

export const feedbackSubmissionSchema = z.object({
  category: z.enum(feedbackCategoryIds),
  rating: z.number().int().min(1).max(5).nullish(),
  name: z.string().trim().max(FEEDBACK_NAME_MAX_LENGTH).optional().default(''),
  email: z
    .string()
    .trim()
    .max(FEEDBACK_EMAIL_MAX_LENGTH)
    .refine((value) => value === '' || emailAddressSchema.safeParse(value).success, {
      message: 'Enter a valid email address, or leave the field blank.',
    })
    .optional()
    .default(''),
  message: z
    .string()
    .trim()
    .min(
      FEEDBACK_MESSAGE_MIN_LENGTH,
      `Please add at least ${FEEDBACK_MESSAGE_MIN_LENGTH} characters so we can understand your feedback.`,
    )
    .max(
      FEEDBACK_MESSAGE_MAX_LENGTH,
      `Keep your message under ${FEEDBACK_MESSAGE_MAX_LENGTH} characters.`,
    ),
  page: z.string().trim().max(FEEDBACK_PAGE_MAX_LENGTH).optional().default(''),
  website: z.string().max(200).optional().default(''),
})

export type FeedbackSubmission = z.infer<typeof feedbackSubmissionSchema>

export type FeedbackEmailInput = {
  category: string
  message: string
  rating?: number | null
  name?: string | null
  email?: string | null
  page?: string | null
  accountEmail?: string | null
  accountName?: string | null
  userId?: string | null
  submittedAt?: Date
}

function singleLine(value: string | null | undefined) {
  return (value ?? '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim()
}

export function formatUtcTimestamp(date: Date) {
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())} ${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}:${pad(date.getUTCSeconds())} UTC`
}

export function buildFeedbackEmail(input: FeedbackEmailInput) {
  const submittedAt =
    input.submittedAt instanceof Date && !Number.isNaN(input.submittedAt.getTime()) ? input.submittedAt : new Date()
  const categoryLabel = feedbackCategoryLabel(input.category)
  const name = singleLine(input.name)
  const accountName = singleLine(input.accountName)
  const email = singleLine(input.email)
  const accountEmail = singleLine(input.accountEmail)
  const userId = singleLine(input.userId)
  const page = singleLine(input.page) || 'Not provided'
  const message = (input.message ?? '').trim()
  const replyEmail = email || accountEmail
  const sender = name || accountName || accountEmail || 'Anonymous'
  const excerptSource = singleLine(message)
  const excerpt = excerptSource.length > 70 ? `${excerptSource.slice(0, 70)}…` : excerptSource
  const subject = singleLine(`[Feedback · ${categoryLabel}] ${sender}: ${excerpt}`)
  const ratingText = input.rating ? `${input.rating} / 5` : 'Not rated'
  const submittedText = formatUtcTimestamp(submittedAt)
  const accountText = accountEmail
    ? `${accountEmail}${userId ? ` (${userId})` : ''}`
    : userId !== ''
      ? userId
      : 'Guest / not signed in'

  const rows: Array<[string, string]> = [
    ['Name', name || 'Not provided'],
    ['Reply email', email || 'Not provided'],
    ['Account', accountText],
    ['Category', categoryLabel],
    ['Rating', ratingText],
    ['Dashboard page', page],
    ['Submitted', submittedText],
  ]

  const detailRows = rows
    .map(
      ([label, value]) =>
        `<tr><td style="padding:6px 16px 6px 0;color:#5b7086;font-size:13px;white-space:nowrap;vertical-align:top;">${escapeHtml(label)}</td><td style="padding:6px 0;color:#102a43;font-size:13px;vertical-align:top;word-break:break-word;">${escapeHtml(value)}</td></tr>`,
    )
    .join('')

  const replyNote = replyEmail
    ? `<p style="margin:18px 0 0;color:#5b7086;font-size:12px;line-height:1.6;">Reply to this email to respond directly to ${escapeHtml(sender)}.</p>`
    : ''

  const html = `<!doctype html>
<html lang="en">
  <body style="margin:0;padding:24px;background:#f3f6fb;font-family:Arial,Helvetica,sans-serif;">
    <div style="max-width:640px;margin:0 auto;border:1px solid #d7e3ef;border-radius:14px;background:#ffffff;overflow:hidden;">
      <div style="padding:20px 24px;background:#0e1219;color:#eef2f7;">
        <p style="margin:0;font-size:11px;letter-spacing:0.14em;color:#8ab4ff;font-weight:700;">INFINITY CODERS AI · FEEDBACK</p>
        <h1 style="margin:6px 0 0;font-size:20px;line-height:1.3;color:#eef2f7;">New dashboard feedback</h1>
      </div>
      <div style="padding:20px 24px;">
        <table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;border-collapse:collapse;">${detailRows}</table>
        <div style="margin:20px 0 0;padding:16px;border:1px solid #d7e3ef;border-radius:10px;background:#f7fafd;">
          <p style="margin:0 0 8px;color:#5b7086;font-size:12px;font-weight:700;letter-spacing:0.08em;">MESSAGE</p>
          <p style="margin:0;color:#102a43;font-size:14px;line-height:1.65;white-space:pre-wrap;word-break:break-word;">${escapeHtml(message)}</p>
        </div>
        ${replyNote}
      </div>
    </div>
  </body>
</html>`

  const text = [
    'New feedback from the INFINITY CODERS AI dashboard',
    '',
    ...rows.map(([label, value]) => `${label}: ${value}`),
    '',
    'Message:',
    message,
  ].join('\n')

  return { subject, html, text, replyEmail }
}
