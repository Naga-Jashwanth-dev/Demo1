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

test('Gemini 3 Flash Lite uses minimal thinking unless Think mode is on', () => {
  assert.deepEqual(
    getChatProviderOptions({ provider: 'google.generative-ai', modelId: 'gemini-3.5-flash-lite' }, false),
    { google: { thinkingConfig: { thinkingLevel: 'minimal' } } },
  )
  assert.deepEqual(
    getChatProviderOptions({ provider: 'google.generative-ai', modelId: 'gemini-3.5-flash-lite' }, true),
    { google: { thinkingConfig: { thinkingLevel: 'medium' } } },
  )
})

test('Gemini 2.5 models keep their supported thinking budgets', () => {
  assert.deepEqual(
    getChatProviderOptions({ provider: 'google.generative-ai', modelId: 'gemini-2.5-flash' }, false),
    { google: { thinkingConfig: { thinkingBudget: 0 } } },
  )
  assert.deepEqual(
    getChatProviderOptions({ provider: 'google.generative-ai', modelId: 'gemini-2.5-pro' }, false),
    { google: { thinkingConfig: { thinkingBudget: 128 } } },
  )
})

test('unknown providers pass no options', () => {
  assert.equal(getChatProviderOptions({ provider: 'other', modelId: 'x' }, false), undefined)
})
