const retryableStatuses = new Set([408, 425, 429, 500, 502, 503, 504])

export type TimeoutSignal = {
  signal: AbortSignal | undefined
  cleanup: () => void
}

export function sleep(ms: number, signal?: AbortSignal) {
  if (ms <= 0) return Promise.resolve()
  return new Promise<void>((resolve) => {
    if (signal?.aborted) {
      resolve()
      return
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort)
      resolve()
    }, ms)
    function onAbort() {
      clearTimeout(timer)
      resolve()
    }
    signal?.addEventListener('abort', onAbort, { once: true })
  })
}

export function isRetryableHttpStatus(status: number) {
  return retryableStatuses.has(status)
}

export function isTransientNetworkError(error: unknown) {
  if (!error || typeof error !== 'object') return false
  const details = error as { name?: unknown; message?: unknown; status?: unknown; statusCode?: unknown }
  if (typeof details.status === 'number' && retryableStatuses.has(details.status)) return true
  if (typeof details.statusCode === 'number' && retryableStatuses.has(details.statusCode)) return true
  const name = String(details.name ?? '')
  if (name === 'TimeoutError' || name === 'NetworkTimeoutError') return true
  if (name === 'AbortError') return false
  const message = String(details.message ?? '').toLowerCase()
  if (!message) return false
  return /failed to fetch|networkerror|network request failed|network error|load failed|fetch failed|err_network|err_internet_disconnected|err_connection|timed out|timeout|socket hang up|econnreset|econnrefused|etimedout|enotfound|temporarily unavailable|service unavailable/.test(message)
}

export function createTimeoutSignal(timeoutMs: number, externalSignal?: AbortSignal): TimeoutSignal {
  if (typeof AbortController === 'undefined') return { signal: externalSignal, cleanup: () => {} }

  const controller = new AbortController()
  const timer = setTimeout(() => {
    const error = new Error(`Request timed out after ${timeoutMs} ms`)
    error.name = 'NetworkTimeoutError'
    controller.abort(error)
  }, timeoutMs)

  const onExternalAbort = () => {
    if (!controller.signal.aborted) controller.abort(externalSignal?.reason)
  }
  if (externalSignal) {
    if (externalSignal.aborted) onExternalAbort()
    else externalSignal.addEventListener('abort', onExternalAbort, { once: true })
  }

  return {
    signal: controller.signal,
    cleanup: () => {
      clearTimeout(timer)
      externalSignal?.removeEventListener('abort', onExternalAbort)
    },
  }
}

export type ResilientFetchOptions = {
  timeoutMs?: number
  retries?: number
  retryBaseDelayMs?: number
  retryMaxDelayMs?: number
  retryStatuses?: boolean
}

/**
 * Fetch with a hard per-attempt timeout, abort-signal support, and bounded
 * retries. Safe for read/transcription endpoints; callers with non-idempotent
 * side effects should keep `retries` at 0 unless the request is retry-safe.
 */
export async function resilientFetch(input: RequestInfo | URL, init: RequestInit = {}, options: ResilientFetchOptions = {}) {
  const { timeoutMs = 30_000, retries = 0, retryBaseDelayMs = 500, retryMaxDelayMs = 4_000, retryStatuses = false } = options
  const externalSignal = init.signal ?? undefined
  let lastError: unknown
  let lastResponse: Response | undefined

  for (let attempt = 0; attempt <= retries; attempt += 1) {
    if (externalSignal?.aborted) throw externalSignal.reason instanceof Error ? externalSignal.reason : new DOMException('Aborted', 'AbortError')

    const timeout = createTimeoutSignal(timeoutMs, externalSignal)
    try {
      const response = await fetch(input, { ...init, signal: timeout.signal })
      if (!retryStatuses || attempt === retries || !isRetryableHttpStatus(response.status)) return response
      lastResponse = response
    } catch (error) {
      if (externalSignal?.aborted) throw error
      lastError = error
      if (attempt === retries || !isTransientNetworkError(error)) throw error
    } finally {
      timeout.cleanup()
    }

    const delay = Math.min(retryMaxDelayMs, retryBaseDelayMs * 2 ** attempt)
    await sleep(delay * (0.75 + Math.random() * 0.5), externalSignal)
  }

  if (lastResponse) return lastResponse
  throw lastError instanceof Error ? lastError : new Error('The network request could not be completed.')
}

/**
 * Waits for the browser to report connectivity when it is currently offline.
 * Resolves false when the device is still offline after the timeout.
 */
export function waitForOnline(timeoutMs = 8_000) {
  if (typeof navigator === 'undefined') return Promise.resolve(true)
  if (navigator.onLine !== false) return Promise.resolve(true)
  if (typeof window === 'undefined') return Promise.resolve(false)

  return new Promise<boolean>((resolve) => {
    let settled = false
    const finish = (online: boolean) => {
      if (settled) return
      settled = true
      window.removeEventListener('online', onOnline)
      clearTimeout(timer)
      resolve(online)
    }
    const onOnline = () => finish(true)
    const timer = setTimeout(() => finish(navigator.onLine !== false), timeoutMs)
    window.addEventListener('online', onOnline, { once: true })
  })
}
