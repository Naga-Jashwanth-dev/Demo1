import { createGroq } from '@ai-sdk/groq'
import { gateway } from 'ai'

const apiKeys = Array.from(new Set(
  ['GROQ_API_KEY', 'GROQ_API_KEY_2', 'GROQ_API_KEY_3', 'GROQ_API_KEY_4', 'GROQ_API_KEY_5']
    .map((name) => process.env[name]?.trim())
    .filter((key): key is string => Boolean(key)),
))

const providers = apiKeys.map((apiKey) => createGroq({ apiKey }))
let nextProviderIndex = 0

export function getGroqModel(allowAdvancedModels = false) {
  const groqModelId = allowAdvancedModels ? 'openai/gpt-oss-120b' : 'openai/gpt-oss-20b'
  const gatewayModelId = allowAdvancedModels ? 'openai/gpt-5.1-thinking' : 'openai/gpt-5-mini'
  if (providers.length === 0) return gateway(gatewayModelId)

  const provider = providers[nextProviderIndex]
  nextProviderIndex = (nextProviderIndex + 1) % providers.length
  return provider(groqModelId)
}

export function getGroqModelWithKey(apiKeyName: 'GROQ_API_KEY_2', allowAdvancedModels = false) {
  const apiKey = process.env[apiKeyName]?.trim()
  if (!apiKey) throw new Error(`${apiKeyName} is not configured.`)

  const modelId = allowAdvancedModels ? 'openai/gpt-oss-120b' : 'openai/gpt-oss-20b'
  return createGroq({ apiKey })(modelId)
}

let chatProviderRotation = 0

function getChatProviders() {
  const chatKeys = Array.from(new Set(
    ['GROQ_API_KEY_2', 'GROQ_API_KEY', 'GROQ_API_KEY_3', 'GROQ_API_KEY_4', 'GROQ_API_KEY_5']
      .map((name) => process.env[name]?.trim())
      .filter((key): key is string => Boolean(key)),
  ))
  const providers = chatKeys.map((apiKey) => createGroq({ apiKey }))
  if (providers.length <= 1) return providers

  // Start each request on a different key so concurrent users spread across all keys
  // instead of everyone hitting the same key first and waiting on a rate limit.
  const start = chatProviderRotation % providers.length
  chatProviderRotation = (chatProviderRotation + 1) % 1_000_000
  return providers.map((_, offset) => providers[(start + offset) % providers.length])
}

export function getChatGroqModels(allowAdvancedModels = false) {
  const groqModelId = allowAdvancedModels ? 'openai/gpt-oss-120b' : 'openai/gpt-oss-20b'
  return getChatProviders().map((provider) => provider(groqModelId))
}

export function getChatGroqVisionModels() {
  return getChatProviders().map((provider) => provider('qwen/qwen3.8-27b'))
}

export function getPortfolioModels(allowAdvancedModels = false) {
  return [
    ...getChatGroqModels(allowAdvancedModels),
    gateway(allowAdvancedModels ? 'openai/gpt-5.1-thinking' : 'openai/gpt-4.1-mini-fast'),
  ]
}
