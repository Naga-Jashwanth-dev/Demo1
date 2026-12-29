import { NextResponse } from 'next/server'
import { getCurrentAccount } from '@/lib/auth/admin'
import { pool } from '@/lib/db'
import { feedbackSubmissionSchema } from '@/lib/feedback'
import { sendFeedbackEmail } from '@/lib/feedback-mail'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000
const RATE_LIMIT_MAX_SUBMISSIONS = 5
const RATE_LIMIT_MAX_TRACKED_CLIENTS = 5000

const submissionsByClient = new Map<string, number[]>()

function isRateLimited(clientKey: string) {
  const now = Date.now()
  const recent = (submissionsByClient.get(clientKey) ?? []).filter((time) => now - time < RATE_LIMIT_WINDOW_MS)

  if (recent.length >= RATE_LIMIT_MAX_SUBMISSIONS) {
    submissionsByClient.set(clientKey, recent)
    return true
  }

  recent.push(now)
  submissionsByClient.set(clientKey, recent)

  if (submissionsByClient.size > RATE_LIMIT_MAX_TRACKED_CLIENTS) {
    for (const [key, times] of submissionsByClient) {
      if (!times.some((time) => now - time < RATE_LIMIT_WINDOW_MS)) submissionsByClient.delete(key)
    }
  }
  return false
}

function clientKeyFrom(request: Request) {
  const forwarded = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
  return forwarded || request.headers.get('x-real-ip')?.trim() || 'anonymous'
}

async function recordDelivery(feedbackId: string, status: 'sent' | 'failed', providerEmailId: string | null) {
  try {
    await pool.query(
      'UPDATE public.feedback SET delivery_status = $2, provider_email_id = $3 WHERE id = $1',
      [feedbackId, status, providerEmailId],
    )
  } catch (error) {
    console.error('[feedback] Could not update delivery status:', error instanceof Error ? error.message : 'unknown error')
  }
}

const feedbackSchemaState = globalThis as typeof globalThis & { feedbackSchemaReady?: Promise<void> }

async function ensureFeedbackTable() {
  if (!feedbackSchemaState.feedbackSchemaReady) {
    feedbackSchemaState.feedbackSchemaReady = pool
      .query(`CREATE TABLE IF NOT EXISTS public.feedback (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id uuid,
        name text,
        email text,
        category text NOT NULL,
        rating integer CHECK (rating IS NULL OR (rating >= 1 AND rating <= 5)),
        message text NOT NULL,
        page text,
        delivery_status text NOT NULL DEFAULT 'pending',
        provider_email_id text,
        created_at timestamptz NOT NULL DEFAULT now()
      )`)
      .then(() => pool.query('CREATE INDEX IF NOT EXISTS feedback_created_at_idx ON public.feedback (created_at DESC)'))
      .then(() => undefined)
      .catch((error) => {
        feedbackSchemaState.feedbackSchemaReady = undefined
        throw error
      })
  }
  return feedbackSchemaState.feedbackSchemaReady
}

export async function POST(request: Request) {
  if (isRateLimited(clientKeyFrom(request))) {
    return NextResponse.json(
      { ok: false, error: 'You have sent several feedback messages recently. Please try again in a few minutes.' },
      { status: 429 },
    )
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ ok: false, error: 'Invalid request.' }, { status: 400 })
  }

  const parsed = feedbackSubmissionSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: parsed.error.issues[0]?.message || 'Check your feedback details and try again.' },
      { status: 400 },
    )
  }

  const { category, rating, name, email, message, page, website } = parsed.data

  // Honeypot field: real visitors never see or fill this input, so treat it as a bot and drop it quietly.
  if (website.trim() !== '') return NextResponse.json({ ok: true })

  let account: { id: string; name: string; email: string } | null = null
  try {
    const current = await getCurrentAccount()
    if (current.authenticated && current.account) {
      account = { id: current.account.id, name: current.account.name, email: current.account.email }
    }
  } catch (error) {
    console.error('[feedback] Account lookup failed:', error instanceof Error ? error.message : 'unknown error')
  }

  const submittedAt = new Date()
  let feedbackId: string | null = null

  try {
    await ensureFeedbackTable()
    const result = await pool.query(
      `INSERT INTO public.feedback (user_id, name, email, category, rating, message, page, delivery_status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'pending')
       RETURNING id`,
      [account?.id ?? null, name || null, email || null, category, rating ?? null, message, page || null],
    )
    feedbackId = (result.rows[0] as { id?: string } | undefined)?.id ?? null
  } catch (error) {
    console.error('[feedback] Could not store submission:', error instanceof Error ? error.message : 'unknown error')
  }

  try {
    const sent = await sendFeedbackEmail({
      category,
      rating: rating ?? null,
      name,
      email,
      message,
      page,
      accountEmail: account?.email ?? null,
      accountName: account?.name ?? null,
      userId: account?.id ?? null,
      submittedAt,
    })
    if (feedbackId) await recordDelivery(feedbackId, 'sent', sent.id)
  } catch (error) {
    console.error('[feedback] Email delivery failed:', error instanceof Error ? error.message : 'unknown error')
    if (feedbackId) await recordDelivery(feedbackId, 'failed', null)
    const reason = error instanceof Error ? error.message : ''
    const needsDomainVerification = /verify a domain|testing emails|verify.*domain|domain.*verif/i.test(reason)
    return NextResponse.json(
      {
        ok: false,
        error: needsDomainVerification
          ? 'Feedback email delivery is not active yet: the sending domain still needs to be verified in Resend. Please try again once the domain shows Verified.'
          : 'We could not send your feedback right now. Please try again in a moment.',
      },
      { status: 502 },
    )
  }

  return NextResponse.json({ ok: true })
}
