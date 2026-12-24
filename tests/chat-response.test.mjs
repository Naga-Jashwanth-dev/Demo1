import assert from 'node:assert/strict'
import test from 'node:test'
import { readAgentResponse } from '../lib/chat-response.ts'

test('reads streaming agent responses and preserves split UTF-8 characters', async () => {
  const encoder = new TextEncoder()
  const encoded = encoder.encode('Hello 🌍')
  const response = new Response(new ReadableStream({
    start(controller) {
      controller.enqueue(encoded.slice(0, 7))
      controller.enqueue(encoded.slice(7, 9))
      controller.enqueue(encoded.slice(9))
      controller.close()
    },
  }))
  const updates = []

  const answer = await readAgentResponse(response, (text) => updates.push(text))

  assert.equal(answer, 'Hello 🌍')
  assert.equal(updates.at(-1), 'Hello 🌍')
  assert.ok(updates.length > 1)
})

test('falls back to the complete response text when stream readers are unavailable', async () => {
  const updates = []
  const response = {
    body: null,
    text: async () => 'Complete response for a browser without stream readers.',
  }

  const answer = await readAgentResponse(response, (text) => updates.push(text))

  assert.equal(answer, 'Complete response for a browser without stream readers.')
  assert.deepEqual(updates, ['Complete response for a browser without stream readers.'])
})

test('stops waiting on a stalled stream so the user can retry', async () => {
  let cancelled = false
  const response = {
    body: {
      getReader() {
        return {
          read: () => new Promise(() => {}),
          cancel: async () => { cancelled = true },
          releaseLock: () => {},
        }
      },
    },
  }

  await assert.rejects(
    () => readAgentResponse(response, () => {}, { idleTimeoutMs: 20 }),
    /STREAM_IDLE_TIMEOUT/,
  )
  assert.equal(cancelled, true)
})
