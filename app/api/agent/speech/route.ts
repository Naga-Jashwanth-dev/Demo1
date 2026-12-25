import { NextResponse } from 'next/server'
import { z } from 'zod'
import { getCurrentAccount } from '@/lib/auth/admin'
import { retryProviderOperation } from '@/lib/ai/provider-resilience'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 30

const voiceId = 'EMxdghWQV7gqV33j4J3F'
const requestSchema = z.object({
  text: z.string().trim().min(1).max(5_000),
  languageCode: z.string().regex(/^[a-z]{2}$/).optional(),
}).strict()

export async function POST(request: Request) {
  const current = await getCurrentAccount()
  if (!current.authenticated || !current.account?.id) {
    return NextResponse.json({ error: 'Sign in to use spoken replies.' }, { status: 401 })
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Send valid text to read aloud.' }, { status: 400 })
  }

  const parsed = requestSchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: 'Text must be between 1 and 5,000 characters.' }, { status: 400 })

  const apiKey = process.env.ELEVENLABS_API_KEY
  if (!apiKey) return NextResponse.json({ error: 'Spoken replies are not configured yet.' }, { status: 503 })

  const deadline = Date.now() + 25_000
  try {
    const upstream = await retryProviderOperation(async () => {
      const timeoutMs = Math.max(2_000, Math.min(22_000, deadline - Date.now()))
      const response = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'audio/mpeg',
          'xi-api-key': apiKey,
        },
        body: JSON.stringify({
          text: parsed.data.text,
          model_id: 'eleven_multilingual_v2',
          language_code: parsed.data.languageCode,
          voice_settings: { stability: 0.5, similarity_boost: 0.75 },
        }),
        signal: AbortSignal.timeout(timeoutMs),
        cache: 'no-store',
      })
      if (response.status === 429 || response.status >= 500) {
        await response.body?.cancel().catch(() => undefined)
        const retryable = new Error(`ElevenLabs upstream failed with status ${response.status}`)
        retryable.name = 'ProviderUpstreamError'
        Object.assign(retryable, { statusCode: response.status, isRetryable: true })
        throw retryable
      }
      return response
    }, { attempts: 3, baseDelayMs: 250, maxDelayMs: 1_200, deadline, signal: request.signal })

    if (!upstream.ok) {
      return NextResponse.json({ error: 'ElevenLabs could not generate speech. Try again shortly.' }, { status: upstream.status === 429 ? 429 : 502, headers: { 'Retry-After': '2' } })
    }

    return new Response(upstream.body, {
      headers: {
        'Content-Type': 'audio/mpeg',
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    })
  } catch {
    return NextResponse.json({ error: 'ElevenLabs could not be reached. Check your connection and try again.' }, { status: 502, headers: { 'Retry-After': '2' } })
  }
}
