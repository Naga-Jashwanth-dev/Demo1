import { transcribe } from 'ai'
import { NextResponse } from 'next/server'
import { getCurrentAccount } from '@/lib/auth/admin'
import { AI_CONFIGURATION_ERROR, getGroqTranscriptionModels } from '@/lib/ai/groq'
import { getAiProviderGate, isRetryableProviderError, retryProviderOperation } from '@/lib/ai/provider-resilience'
import { getMembershipContext, getFeatureUpgradeMessage } from '@/lib/membership'

export const runtime = 'nodejs'
export const maxDuration = 30

const maxAudioBytes = 8 * 1024 * 1024
const supportedAudioTypes = new Set([
  'audio/aac',
  'audio/flac',
  'audio/m4a',
  'audio/mp4',
  'audio/mpeg',
  'audio/mpga',
  'audio/ogg',
  'audio/wav',
  'audio/webm',
  'audio/x-m4a',
  'audio/x-wav',
])

export async function POST(request: Request) {
  const current = await getCurrentAccount()
  if (!current.authenticated || !current.account?.id) {
    return NextResponse.json({ error: 'Sign in to use voice input.' }, { status: 401 })
  }

  const membership = await getMembershipContext(current.account, { includeUsage: false })
  if (!membership.isAdmin && (!membership.membership.plan.allowAiChat || membership.membership.plan.monthlyChatLimit <= 0)) {
    return NextResponse.json({
      error: getFeatureUpgradeMessage(membership.membership.planCode, 'Voice input'),
    }, { status: 403 })
  }

  const contentLength = Number(request.headers.get('content-length'))
  if (Number.isFinite(contentLength) && contentLength > maxAudioBytes + 128 * 1024) {
    return NextResponse.json({ error: 'Keep voice messages under 8 MB and try again.' }, { status: 413 })
  }

  let audio: FormDataEntryValue | null
  try {
    audio = (await request.formData()).get('audio')
  } catch {
    return NextResponse.json({ error: 'Send a valid voice recording and try again.' }, { status: 400 })
  }

  if (!(audio instanceof File) || audio.size === 0 || audio.size > maxAudioBytes) {
    return NextResponse.json({ error: 'Choose a non-empty voice recording smaller than 8 MB.' }, { status: 400 })
  }

  const mediaType = audio.type.toLowerCase().split(';')[0]
  if (!supportedAudioTypes.has(mediaType)) {
    return NextResponse.json({ error: 'This audio format is not supported. Record again using your browser.' }, { status: 415 })
  }

  const audioBytes = new Uint8Array(await audio.arrayBuffer())
  const models = getGroqTranscriptionModels()
  if (models.length === 0) {
    return NextResponse.json({ error: AI_CONFIGURATION_ERROR }, { status: 503 })
  }

  const deadline = Date.now() + 25_000
  const gate = getAiProviderGate()
  try {
    const result = await retryProviderOperation(async () => {
      let lastError: unknown = new Error('Voice transcription could not finish.')
      for (const model of models) {
        const remaining = Math.max(0, deadline - Date.now())
        if (remaining < 1_000) throw lastError
        const release = await gate.acquire({ signal: request.signal, timeoutMs: Math.max(500, remaining) })
        if (!release) {
          const busy = new Error('Voice transcription is busy right now.')
          busy.name = 'ProviderBusyError'
          throw busy
        }
        try {
          return await transcribe({
            model,
            audio: audioBytes,
            abortSignal: AbortSignal.timeout(Math.max(1_000, Math.min(25_000, deadline - Date.now()))),
          })
        } catch (error) {
          lastError = error
          if (request.signal.aborted || !isRetryableProviderError(error)) throw error
        } finally {
          release()
        }
      }
      throw lastError
    }, { attempts: 2, baseDelayMs: 300, maxDelayMs: 1_200, signal: request.signal, deadline })

    return NextResponse.json({ text: result.text }, {
      headers: { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' },
    })
  } catch (error) {
    if (error instanceof Error && error.message === AI_CONFIGURATION_ERROR) {
      return NextResponse.json({ error: AI_CONFIGURATION_ERROR }, { status: 503 })
    }
    if (error instanceof Error && error.name === 'ProviderBusyError') {
      return NextResponse.json({ error: 'Voice input is handling a lot of requests right now. Please try again in a moment.' }, { status: 503, headers: { 'Retry-After': '2' } })
    }
    return NextResponse.json({ error: 'Voice transcription could not finish. Check your connection and try again.' }, { status: 502, headers: { 'Retry-After': '2' } })
  }
}
