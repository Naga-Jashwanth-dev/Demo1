import assert from 'node:assert/strict'
import test from 'node:test'
import { getPortfolioModels } from '../lib/ai/groq.ts'

test('portfolio generation always has a current Gateway model fallback', () => {
  const models = getPortfolioModels()
  assert.equal(models.at(-1)?.modelId, 'openai/gpt-4.1-mini-fast')
})

test('advanced portfolio plans use the current advanced Gateway model fallback', () => {
  const models = getPortfolioModels(true)
  assert.equal(models.at(-1)?.modelId, 'openai/gpt-5.1-thinking')
})
