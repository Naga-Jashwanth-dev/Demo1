import { createGoogleGenerativeAI } from '@ai-sdk/google'
import { browserSearch, createGroq } from '@ai-sdk/groq'

// All AI work runs only on the project's own provider keys (Groq, then Google
// Gemini). Never add Vercel AI Gateway models here: they bill the Vercel account credits.
export const AI_CONFIGURATION_ERROR =
  'AI is not configured. Add a GROQ_API_KEY or GOOGLE_GENERATIVE_AI_API_KEY to the server environment, then try again.'

const groqKeyNames = [
  'GROQ_API_KEY',
  'GROQ_API_KEY_2',
  'GROQ_API_KEY_3',
  'GROQ_API_KEY_4',
  'GROQ_API_KEY_5',
] as const

const groqTextModelIds = {
  standard: 'openai/gpt-oss-20b',
  advanced: 'openai/gpt-oss-120b',
} as const

// Llama 4 vision models were retired from Groq's API; qwen/qwen3.8-27b is its current multimodal model.
const groqVisionModelIds = [
  'qwen/qwen3.8-27b',
] as const

// New Google API keys reject Gemini 2.5 models as "no longer available to new
// users"; Gemini 3.5 Flash Lite stays fast enough for structured extraction.
const googleTextModelIds = {
  standard: 'gemini-3.5-flash-lite',
  advanced: 'gemini-3.5-flash-lite',
} as const

let cachedGroqKeySignature: string | null = null
let cachedGroqProviders: ReturnType<typeof createGroq>[] = []
let nextGroqProviderIndex = 0

function getGroqProviders() {
  const apiKeys = Array.from(new Set(
    groqKeyNames
      .map((name) => process.env[name]?.trim())
      .filter((key): key is string => Boolean(key)),
  ))
  const signature = apiKeys.join('\n')
  if (signature !== cachedGroqKeySignature) {
    cachedGroqKeySignature = signature
    cachedGroqProviders = apiKeys.map((apiKey) => createGroq({ apiKey }))
  }
  return cachedGroqProviders
}

let cachedGoogleKey: string | null = null
let cachedGoogleProvider: ReturnType<typeof createGoogleGenerativeAI> | null = null

function getGoogleProvider() {
  const apiKey = process.env.GOOGLE_GENERATIVE_AI_API_KEY?.trim()
  if (!apiKey) return null
  if (!cachedGoogleProvider || cachedGoogleKey !== apiKey) {
    cachedGoogleKey = apiKey
    cachedGoogleProvider = createGoogleGenerativeAI({ apiKey })
  }
  return cachedGoogleProvider
}

function nextGroqProvider() {
  const providers = getGroqProviders()
  if (providers.length === 0) return null
  const provider = providers[nextGroqProviderIndex % providers.length]
  nextGroqProviderIndex = (nextGroqProviderIndex + 1) % providers.length
  return provider
}

export function isAiConfigured() {
  return getGroqProviders().length > 0 || getGoogleProvider() !== null
}

export function getGoogleModel(allowAdvancedModels = false) {
  const provider = getGoogleProvider()
  if (!provider) return null
  return provider(allowAdvancedModels ? googleTextModelIds.advanced : googleTextModelIds.standard)
}

export function getGroqModel(allowAdvancedModels = false) {
  const provider = nextGroqProvider()
  if (!provider) {
    const googleModel = getGoogleModel(allowAdvancedModels)
    if (googleModel) return googleModel
    throw new Error(AI_CONFIGURATION_ERROR)
  }
  return provider(allowAdvancedModels ? groqTextModelIds.advanced : groqTextModelIds.standard)
}

export function getGroqModelWithKey(apiKeyName: 'GROQ_API_KEY_2', allowAdvancedModels = false) {
  const apiKey = process.env[apiKeyName]?.trim()
  if (!apiKey) throw new Error(`${apiKeyName} is not configured.`)

  return createGroq({ apiKey })(allowAdvancedModels ? groqTextModelIds.advanced : groqTextModelIds.standard)
}

export function getChatGroqModels(allowAdvancedModels = false) {
  return getGroqProviders().map((provider) =>
    provider(allowAdvancedModels ? groqTextModelIds.advanced : groqTextModelIds.standard))
}

export function getChatGroqVisionModels() {
  return getGroqProviders().flatMap((provider) => groqVisionModelIds.map((modelId) => provider(modelId)))
}

export function getChatTextModels(allowAdvancedModels = false) {
  const googleModel = getGoogleModel(allowAdvancedModels)
  return [
    ...getChatGroqModels(allowAdvancedModels),
    ...(googleModel ? [googleModel] : []),
  ]
}

export function getPortfolioModels(allowAdvancedModels = false) {
  return getChatTextModels(allowAdvancedModels)
}

export function getGroqTranscriptionModel() {
  const provider = nextGroqProvider()
  if (!provider) throw new Error(AI_CONFIGURATION_ERROR)
  return provider.transcription('whisper-large-v3-turbo')
}

export function getGroqTranscriptionModels() {
  return getGroqProviders().map((provider) => provider.transcription('whisper-large-v3-turbo'))
}

export function getGroqLiveSearchTool() {
  return browserSearch({})
}

export function getGoogleLiveSearchTool() {
  const provider = getGoogleProvider()
  return provider ? provider.tools.googleSearch({}) : null
}
