import assert from 'node:assert/strict'
import test from 'node:test'
import { createConcurrencyGate, isRetryableProviderError, retryProviderOperation } from '../lib/ai/provider-resilience.ts'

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
