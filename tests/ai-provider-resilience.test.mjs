import assert from 'node:assert/strict'
import test from 'node:test'
import { createConcurrencyGate, isRetryableProviderError, raceHedgedAttempts, retryProviderOperation } from '../lib/ai/provider-resilience.ts'

test('identifies retryable provider errors', () => {
  assert.equal(isRetryableProviderError(Object.assign(new Error('rate limited'), { statusCode: 429 })), true)
  assert.equal(isRetryableProviderError(Object.assign(new Error('overloaded'), { statusCode: 503 })), true)
  assert.equal(isRetryableProviderError(Object.assign(new Error('x'), { name: 'APICallError' })), true)
  assert.equal(isRetryableProviderError(new Error('fetch failed: ECONNRESET')), true)
  assert.equal(isRetryableProviderError(Object.assign(new Error('x'), { name: 'AbortError' })), false)
  assert.equal(isRetryableProviderError(new Error('Invalid prompt schema')), false)
})

test('retries transient provider failures and succeeds', async () => {
  let attempts = 0
  const result = await retryProviderOperation(async () => {
    attempts += 1
    if (attempts < 3) throw Object.assign(new Error('too many requests'), { statusCode: 429 })
    return 'done'
  }, { attempts: 3, baseDelayMs: 5, maxDelayMs: 20 })

  assert.equal(result, 'done')
  assert.equal(attempts, 3)
})

test('does not retry non-retryable provider errors', async () => {
  let attempts = 0
  await assert.rejects(
    retryProviderOperation(async () => {
      attempts += 1
      throw new Error('Invalid input')
    }, { attempts: 3, baseDelayMs: 5 }),
    /Invalid input/,
  )
  assert.equal(attempts, 1)
})

test('stops retrying when the client aborts', async () => {
  const controller = new AbortController()
  let attempts = 0
  await assert.rejects(
    retryProviderOperation(async () => {
      attempts += 1
      controller.abort()
      throw Object.assign(new Error('rate limited'), { statusCode: 429 })
    }, { attempts: 3, baseDelayMs: 50, signal: controller.signal }),
  )
  assert.equal(attempts, 1)
})

test('concurrency gate limits parallel work and queues the rest', async () => {
  const gate = createConcurrencyGate(2)
  let active = 0
  let peak = 0
  let completed = 0

  const tasks = Array.from({ length: 6 }, () => gate.run(async () => {
    active += 1
    peak = Math.max(peak, active)
    await new Promise((resolve) => setTimeout(resolve, 10))
    active -= 1
    completed += 1
  }))

  const results = await Promise.all(tasks)
  assert.equal(results.length, 6)
  assert.equal(completed, 6)
  assert.equal(peak, 2)
  assert.deepEqual(gate.stats(), { active: 0, queued: 0, limit: 2 })
})

test('concurrency gate returns null when the wait timeout expires', async () => {
  const gate = createConcurrencyGate(1)
  const release = await gate.acquire({ timeoutMs: 100 })
  assert.ok(release)
  const second = await gate.acquire({ timeoutMs: 15 })
  assert.equal(second, null)
  release()
  assert.deepEqual(gate.stats(), { active: 0, queued: 0, limit: 1 })
})

test('hedged race fails over to the next provider as soon as the first one rejects', async () => {
  const started = []
  const result = await raceHedgedAttempts(
    ['first', 'second'],
    async (candidate) => {
      started.push(candidate)
      if (candidate === 'first') throw Object.assign(new Error('rate limited'), { statusCode: 429 })
      return 'answer'
    },
    { deadline: Date.now() + 5_000, attemptTimeoutMs: 1_000, hedgeDelayMs: 5_000, minAttemptMs: 100 },
  )

  assert.equal(result, 'answer')
  assert.deepEqual(started, ['first', 'second'])
})

test('hedged race starts a parallel attempt for a slow provider and aborts the loser', async () => {
  let loserAborted = false
  const result = await raceHedgedAttempts(
    ['slow', 'fast'],
    (candidate, signal) => new Promise((resolve, reject) => {
      if (candidate === 'slow') {
        signal.addEventListener('abort', () => {
          loserAborted = true
          reject(new Error('aborted'))
        })
        return
      }
      setTimeout(() => resolve('fast answer'), 10)
    }),
    { deadline: Date.now() + 5_000, attemptTimeoutMs: 2_000, hedgeDelayMs: 25, minAttemptMs: 500 },
  )

  assert.equal(result, 'fast answer')
  await new Promise((resolve) => setTimeout(resolve, 10))
  assert.equal(loserAborted, true)
})

test('hedged race rejects once the deadline leaves no time for another attempt', async () => {
  await assert.rejects(
    raceHedgedAttempts(
      ['slow'],
      (_candidate, signal) => new Promise((_resolve, reject) => {
        signal.addEventListener('abort', () => reject(new Error('timed out')))
      }),
      { deadline: Date.now() + 80, attemptTimeoutMs: 60, hedgeDelayMs: 10, minAttemptMs: 40 },
    ),
    /timed out/,
  )
})

test('hedged race rejects with the last provider error when every candidate fails', async () => {
  await assert.rejects(
    raceHedgedAttempts(
      ['first', 'second'],
      async (candidate) => {
        throw new Error(`${candidate} failed`)
      },
      { deadline: Date.now() + 5_000, attemptTimeoutMs: 1_000, hedgeDelayMs: 50, minAttemptMs: 100 },
    ),
    /second failed/,
  )
})
