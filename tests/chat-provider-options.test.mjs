import assert from 'node:assert/strict'
import test from 'node:test'
import { getChatProviderOptions } from '../lib/ai/chat-provider-options.ts'

test('chat uses low Groq reasoning effort so the answer starts streaming quickly', () => {
  const options = getChatProviderOptions({ provider: 'groq.chat', modelId: 'openai/gpt-oss-20b' }, false)
  assert.deepEqual(options, { groq: { reasoningEffort: 'low' } })
})

test('Think mode keeps more Groq reasoning effort', () => {
  const options = getChatProviderOptions({ provider: 'groq.chat', modelId: 'openai/gpt-oss-120b' }, true)
  assert.deepEqual(options, { groq: { reasoningEffort: 'medium' } })
})

test('Gemini 2.5 Flash skips thinking unless Think mode is on', () => {
  assert.deepEqual(
    getChatProviderOptions({ provider: 'google.generative-ai', modelId: 'gemini-2.5-flash' }, false),
    { google: { thinkingConfig: { thinkingBudget: 0 } } },
  )
  assert.deepEqual(
    getChatProviderOptions({ provider: 'google.generative-ai', modelId: 'gemini-2.5-flash' }, true),
    { google: { thinkingConfig: { thinkingBudget: 512 } } },
  )
})

test('Gemini 2.5 Pro keeps the minimum supported thinking budget when Think is off', () => {
  assert.deepEqual(
    getChatProviderOptions({ provider: 'google.generative-ai', modelId: 'gemini-2.5-pro' }, false),
    { google: { thinkingConfig: { thinkingBudget: 128 } } },
  )
})

test('unknown providers pass no options', () => {
  assert.equal(getChatProviderOptions({ provider: 'other', modelId: 'x' }, false), undefined)
})
