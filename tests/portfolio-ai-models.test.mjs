import assert from 'node:assert/strict'
import test from 'node:test'
import { getPortfolioModels } from '../lib/ai/groq.ts'

const providerKeyNames = [
  'GROQ_API_KEY',
  'GROQ_API_KEY_2',
  'GROQ_API_KEY_3',
  'GROQ_API_KEY_4',
  'GROQ_API_KEY_5',
  'GOOGLE_GENERATIVE_AI_API_KEY',
]

function withProviderEnv(overrides, run) {
  const previous = new Map(providerKeyNames.map((name) => [name, process.env[name]]))
  for (const name of providerKeyNames) delete process.env[name]
  for (const [name, value] of Object.entries(overrides)) process.env[name] = value
  try {
    return run()
  } finally {
    for (const name of providerKeyNames) delete process.env[name]
    for (const [name, value] of previous) {
      if (value !== undefined) process.env[name] = value
    }
  }
}

test('portfolio generation uses only the configured Groq key and never the Vercel AI Gateway', () => {
  withProviderEnv({ GROQ_API_KEY: 'test-groq-key' }, () => {
    const models = getPortfolioModels()
    assert.equal(models.length, 1)
    assert.equal(models[0].provider, 'groq.chat')
    assert.equal(models[0].modelId, 'openai/gpt-oss-20b')
  })
})

test('advanced portfolio plans use the advanced Groq model on each configured Groq key', () => {
  withProviderEnv({ GROQ_API_KEY: 'test-groq-key', GROQ_API_KEY_2: 'test-groq-key-2' }, () => {
    const models = getPortfolioModels(true)
    assert.deepEqual(models.map((model) => model.provider), ['groq.chat', 'groq.chat'])
    assert.ok(models.every((model) => model.modelId === 'openai/gpt-oss-120b'))
  })
})

test('the project Google key is the only fallback after the Groq keys', () => {
  withProviderEnv({ GROQ_API_KEY: 'test-groq-key', GOOGLE_GENERATIVE_AI_API_KEY: 'test-google-key' }, () => {
    const models = getPortfolioModels()
    assert.equal(models.length, 2)
    assert.equal(models[0].provider, 'groq.chat')
    assert.equal(models[1].provider, 'google.generative-ai')
    assert.equal(models[1].modelId, 'gemini-3.5-flash-lite')
  })
})

test('portfolio generation has no models when no own provider key is configured', () => {
  withProviderEnv({}, () => {
    assert.deepEqual(getPortfolioModels(), [])
  })
})
