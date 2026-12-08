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

function getChatProviders() {
  const chatKeys = Array.from(new Set(
    ['GROQ_API_KEY_2', 'GROQ_API_KEY', 'GROQ_API_KEY_3', 'GROQ_API_KEY_4', 'GROQ_API_KEY_5']
      .map((name) => process.env[name]?.trim())
      .filter((key): key is string => Boolean(key)),
  ))

  return chatKeys.map((apiKey) => createGroq({ apiKey }))
}

export function getChatGroqModels(allowAdvancedModels = false) {
  const groqModelId = allowAdvancedModels ? 'openai/gpt-oss-120b' : 'openai/gpt-oss-20b'
  const gatewayModelId = allowAdvancedModels ? 'openai/gpt-5.1-thinking' : 'openai/gpt-4o-mini-fast'
  const chatProviders = getChatProviders()
  return chatProviders.length
    ? [...chatProviders.map((provider) => provider(groqModelId)), gateway(gatewayModelId)]
    : [gateway(gatewayModelId)]
}

export function getChatGroqVisionModels() {
  const chatProviders = getChatProviders()
  const gatewayVisionModel = gateway('openai/gpt-4o-mini-fast')
  return chatProviders.length
    ? [...chatProviders.map((provider) => provider('qwen/qwen3.8-27b')), gatewayVisionModel]
    : [gatewayVisionModel]
}
