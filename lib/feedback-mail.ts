import { FEEDBACK_INBOX_EMAIL, buildFeedbackEmail, type FeedbackEmailInput } from '@/lib/feedback'

const RESEND_API_URL = 'https://api.resend.com/emails'
const FALLBACK_FROM_ADDRESS = 'INFINITY CODERS AI <onboarding@resend.dev>'

export class FeedbackEmailError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'FeedbackEmailError'
  }
}

function resolveFromAddress() {
  const explicit = process.env.FEEDBACK_FROM_EMAIL?.trim()
  if (explicit) return explicit
  const domain = process.env.RESEND_EMAIL_DOMAIN?.trim().replace(/^https?:\/\//, '').replace(/\/+$/, '')
  if (domain) return `INFINITY CODERS AI <feedback@${domain}>`
  return FALLBACK_FROM_ADDRESS
}

type ResendResult = { ok: true; id: string | null } | { ok: false; status: number; message: string }

async function postToResend(apiKey: string, from: string, payload: Record<string, unknown>): Promise<ResendResult> {
  try {
    const response = await fetch(RESEND_API_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ ...payload, from }),
      cache: 'no-store',
      signal: AbortSignal.timeout(15_000),
    })
    const body = (await response.json().catch(() => null)) as { id?: string; message?: string; error?: string } | null
    if (response.ok) return { ok: true, id: body?.id ?? null }
    return {
      ok: false,
      status: response.status,
      message: body?.message || body?.error || `Resend responded with status ${response.status}.`,
    }
  } catch (error) {
    return {
      ok: false,
      status: 0,
      message: error instanceof Error ? error.message : 'The email service could not be reached.',
    }
  }
}

// Resend only allows the shared `onboarding@resend.dev` sender to reach the account owner's
// own address until a sending domain is verified. Its error names that address, so we can
// still deliver the notification instead of losing it while DNS records are pending.
function testModeRecipientFrom(message: string) {
  const match = message.match(/only send testing emails to your own email address \(([^)]+)\)/i)
  const address = match?.[1]?.replace(/^mailto:/i, '').trim()
  return address && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address) ? address : null
}

export async function sendFeedbackEmail(input: FeedbackEmailInput): Promise<{ id: string | null }> {
  const apiKey = process.env.RESEND_API_KEY?.trim()
  if (!apiKey) throw new FeedbackEmailError('Email delivery is not configured.')

  const email = buildFeedbackEmail(input)
  const payload: Record<string, unknown> = {
    to: [FEEDBACK_INBOX_EMAIL],
    subject: email.subject,
    html: email.html,
    text: email.text,
  }
  if (email.replyEmail) payload.reply_to = email.replyEmail

  const primaryFrom = resolveFromAddress()
  const primary = await postToResend(apiKey, primaryFrom, payload)
  if (primary.ok) return { id: primary.id }

  const canRetryWithFallback =
    primaryFrom !== FALLBACK_FROM_ADDRESS &&
    (primary.status === 403 || primary.status === 422 || primary.status === 400) &&
    /domain|verify|from/i.test(primary.message)

  if (!canRetryWithFallback) throw new FeedbackEmailError(primary.message)

  const fallback = await postToResend(apiKey, FALLBACK_FROM_ADDRESS, payload)
  if (fallback.ok) return { id: fallback.id }

  const ownerRecipient = testModeRecipientFrom(fallback.message)
  if (ownerRecipient && ownerRecipient.toLowerCase() !== FEEDBACK_INBOX_EMAIL.toLowerCase()) {
    const ownerDelivery = await postToResend(apiKey, FALLBACK_FROM_ADDRESS, { ...payload, to: [ownerRecipient] })
    if (ownerDelivery.ok) return { id: ownerDelivery.id }
  }

  throw new FeedbackEmailError(fallback.message)
}
