function sleep(ms: number, signal?: AbortSignal) {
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

const retryableStatusCodes = new Set([408, 409, 425, 429, 500, 502, 503, 504])
const retryableErrorNames = new Set([
  'APICallError',
  'RetryError',
  'NoOutputGeneratedError',
  'NoObjectGeneratedError',
  'NetworkTimeoutError',
  'TimeoutError',
  'FetchError',
])
const nonRetryableErrorNames = new Set(['AbortError', 'AI_LoadAPIKeyError', 'ConfigurationError'])

type ErrorLike = {
  name?: unknown
  message?: unknown
  status?: unknown
  statusCode?: unknown
  isRetryable?: unknown
  response?: { status?: unknown }
  lastError?: unknown
  cause?: unknown
}

function inspectError(error: unknown, depth = 0): boolean {
  if (!error || typeof error !== 'object' || depth > 3) return false
  const details = error as ErrorLike
  const name = String(details.name ?? '')

  if (details.isRetryable === true) return true
  if (details.isRetryable === false && retryableStatusCodes.has(Number(details.statusCode))) return true
  if (nonRetryableErrorNames.has(name)) return false
  if (retryableErrorNames.has(name)) return true

  const status = typeof details.statusCode === 'number' ? details.statusCode : typeof details.status === 'number' ? details.status : details.response?.status
  if (typeof status === 'number') return retryableStatusCodes.has(status)

  const message = String(details.message ?? '').toLowerCase()
  if (/rate limit|too many requests|quota exceeded|\b429\b|timed out|timeout|overloaded|service unavailable|\b503\b|\b502\b|\b500\b|fetch failed|socket hang up|econnreset|econnrefused|etimedout|enotfound|network error|temporarily unavailable/.test(message)) {
    return true
  }

  if (details.lastError && inspectError(details.lastError, depth + 1)) return true
  if (details.cause && inspectError(details.cause, depth + 1)) return true
  return false
}

export function isRetryableProviderError(error: unknown) {
  return inspectError(error)
}

export type RetryOptions = {
  attempts?: number
  baseDelayMs?: number
  maxDelayMs?: number
  signal?: AbortSignal
  deadline?: number
  onRetry?: (info: { attempt: number; delayMs: number; error: unknown }) => void
}

/**
 * Runs a provider operation with bounded exponential backoff for transient
 * failures (rate limits, upstream 5xx, network errors, timeouts). Never
 * retries client aborts and never starts an attempt past the deadline.
 */
export async function retryProviderOperation<T>(operation: () => Promise<T>, options: RetryOptions = {}) {
  const { attempts = 2, baseDelayMs = 300, maxDelayMs = 2_000, signal, deadline, onRetry } = options
  let lastError: unknown

  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    if (signal?.aborted) throw lastError ?? (signal.reason instanceof Error ? signal.reason : new DOMException('Aborted', 'AbortError'))
    try {
      return await operation()
    } catch (error) {
      lastError = error
      if (signal?.aborted || attempt >= attempts || !isRetryableProviderError(error)) throw error

      const jittered = baseDelayMs * 2 ** (attempt - 1) * (0.75 + Math.random() * 0.5)
      const remainingBudget = deadline ? deadline - Date.now() : Number.POSITIVE_INFINITY
      if (remainingBudget <= 250) throw error
      const delayMs = Math.min(maxDelayMs, jittered, Math.max(0, remainingBudget - 200))
      onRetry?.({ attempt, delayMs, error })
      await sleep(delayMs, signal)
    }
  }

  throw lastError
}

export type ConcurrencyGate = {
  acquire: (options?: { signal?: AbortSignal; timeoutMs?: number }) => Promise<(() => void) | null>
  run: <T>(operation: () => Promise<T>, options?: { signal?: AbortSignal; timeoutMs?: number }) => Promise<T | null>
  stats: () => { active: number; queued: number; limit: number }
}

type Waiter = {
  grant: () => void
  timer: ReturnType<typeof setTimeout>
  onAbort?: () => void
  signal?: AbortSignal
}

/**
 * FIFO concurrency gate. Keeps bursts from many simultaneous users queued in
 * memory instead of slamming provider rate limits, and fails waiting callers
 * with null after the wait timeout so routes can respond with Retry-After.
 */
export function createConcurrencyGate(limit: number, defaultWaitMs = 15_000): ConcurrencyGate {
  const capacity = Math.max(1, Math.floor(limit))
  let active = 0
  const queue: Waiter[] = []

  function release() {
    active = Math.max(0, active - 1)
    while (queue.length && active < capacity) {
      const next = queue.shift()
      if (!next) break
      clearTimeout(next.timer)
      if (next.signal && next.onAbort) next.signal.removeEventListener('abort', next.onAbort)
      next.grant()
      return
    }
  }

  function acquire(options: { signal?: AbortSignal; timeoutMs?: number } = {}) {
    const { signal, timeoutMs = defaultWaitMs } = options
    if (signal?.aborted) return Promise.resolve(null)

    if (active < capacity) {
      active += 1
      let released = false
      const releaseOnce = () => {
        if (released) return
        released = true
        release()
      }
      return Promise.resolve(releaseOnce)
    }

    return new Promise<(() => void) | null>((resolve) => {
      let settled = false
      const waiter: Waiter = {
        signal,
        timer: setTimeout(() => {
          if (settled) return
          settled = true
          const index = queue.indexOf(waiter)
          if (index >= 0) queue.splice(index, 1)
          if (signal && waiter.onAbort) signal.removeEventListener('abort', waiter.onAbort)
          resolve(null)
        }, Math.max(0, timeoutMs)),
        grant: () => {
          if (settled) {
            release()
            return
          }
          settled = true
          active += 1
          let released = false
          resolve(() => {
            if (released) return
            released = true
            release()
          })
        },
      }
      waiter.onAbort = () => {
        if (settled) return
        settled = true
        clearTimeout(waiter.timer)
        const index = queue.indexOf(waiter)
        if (index >= 0) queue.splice(index, 1)
        resolve(null)
      }
      if (signal) signal.addEventListener('abort', waiter.onAbort, { once: true })
      queue.push(waiter)
    })
  }

  return {
    acquire,
    async run(operation, options) {
      const slot = await acquire(options)
      if (!slot) return null
      try {
        return await operation()
      } finally {
        slot()
      }
    },
    stats: () => ({ active, queued: queue.length, limit: capacity }),
  }
}

let providerGate: ConcurrencyGate | null = null
let providerGateLimit = 0

export function getAiProviderGate() {
  const configured = Number(process.env.AI_MAX_CONCURRENT_PROVIDER_CALLS)
  const limit = Number.isFinite(configured) && configured > 0 ? Math.min(200, Math.floor(configured)) : 24
  if (!providerGate || providerGateLimit !== limit) {
    providerGate = createConcurrencyGate(limit)
    providerGateLimit = limit
  }
  return providerGate
}

export function getAiProviderQueueTimeoutMs() {
  const configured = Number(process.env.AI_PROVIDER_QUEUE_TIMEOUT_MS)
  return Number.isFinite(configured) && configured > 0 ? Math.min(30_000, Math.floor(configured)) : 15_000
}
