import assert from 'node:assert/strict'
import test from 'node:test'
import { createTimeoutSignal, isRetryableHttpStatus, isTransientNetworkError, resilientFetch } from '../lib/network-resilience.ts'

test('classifies retryable HTTP statuses', () => {
  for (const status of [408, 425, 429, 500, 502, 503, 504]) {
    assert.equal(isRetryableHttpStatus(status), true)
  }
  for (const status of [400, 401, 403, 404, 409, 413, 422]) {
    assert.equal(isRetryableHttpStatus(status), false)
  }
})

test('classifies transient network errors but not client aborts', () => {
  assert.equal(isTransientNetworkError(new TypeError('Failed to fetch')), true)
  assert.equal(isTransientNetworkError(Object.assign(new Error('timed out'), { name: 'NetworkTimeoutError' })), true)
  assert.equal(isTransientNetworkError(Object.assign(new Error('x'), { status: 503 })), true)
  assert.equal(isTransientNetworkError(Object.assign(new Error('aborted'), { name: 'AbortError' })), false)
  assert.equal(isTransientNetworkError(new Error('Invalid input')), false)
  assert.equal(isTransientNetworkError(null), false)
})

test('createTimeoutSignal aborts after the timeout and cleans up', async () => {
  const { signal, cleanup } = createTimeoutSignal(15)
  assert.ok(signal)
  assert.equal(signal.aborted, false)
  await new Promise((resolve) => setTimeout(resolve, 40))
  assert.equal(signal.aborted, true)
  cleanup()
})

test('createTimeoutSignal forwards an external abort', () => {
  const controller = new AbortController()
  const { signal, cleanup } = createTimeoutSignal(5_000, controller.signal)
  controller.abort()
  assert.equal(signal.aborted, true)
  cleanup()
})

test('resilientFetch retries retryable statuses and returns the successful response', async () => {
  const originalFetch = globalThis.fetch
  let calls = 0
  globalThis.fetch = async () => {
    calls += 1
    if (calls === 1) return new Response('busy', { status: 503 })
    return new Response('ok', { status: 200 })
  }
  try {
    const response = await resilientFetch('https://example.test/retry', {}, { timeoutMs: 1_000, retries: 2, retryStatuses: true, retryBaseDelayMs: 5 })
    assert.equal(response.status, 200)
    assert.equal(await response.text(), 'ok')
    assert.equal(calls, 2)
  } finally {
    globalThis.fetch = originalFetch
  }
})

test('resilientFetch retries network errors but stops after the retry budget', async () => {
  const originalFetch = globalThis.fetch
  let calls = 0
  globalThis.fetch = async () => {
    calls += 1
    throw new TypeError('Failed to fetch')
  }
  try {
    await assert.rejects(
      resilientFetch('https://example.test/offline', {}, { timeoutMs: 1_000, retries: 1, retryBaseDelayMs: 5 }),
      /Failed to fetch/,
    )
    assert.equal(calls, 2)
  } finally {
    globalThis.fetch = originalFetch
  }
})

test('resilientFetch aborts a hung request after the timeout', async () => {
  const originalFetch = globalThis.fetch
  globalThis.fetch = (_input, init) => new Promise((_resolve, reject) => {
    init?.signal?.addEventListener('abort', () => {
      const error = new Error('The operation was aborted')
      error.name = 'AbortError'
      reject(error)
    })
  })
  try {
    await assert.rejects(
      resilientFetch('https://example.test/hang', {}, { timeoutMs: 20, retries: 0 }),
      /aborted|timeout/i,
    )
  } finally {
    globalThis.fetch = originalFetch
  }
})
