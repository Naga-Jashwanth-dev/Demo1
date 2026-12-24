import { generateText } from 'ai'
import { getChatGroqModels } from '@/lib/ai/groq'
import {
  APP_HTML_SYSTEM_PROMPT,
  APP_IMAGE_BASE_PATH,
  buildAppHtmlPrompt,
  cleanGeneratedHtml,
  isCompleteHtmlDocument,
  prepareGeneratedAppHtml,
} from '@/lib/app-builder-html'

type AppHtmlModel = ReturnType<typeof getChatGroqModels>[number]

const PRIMARY_MAX_TOKENS = 12_000
const CONTINUATION_MAX_TOKENS = 6_000
const TOTAL_BUDGET_MS = 50_000
const CONTINUATION_CONTEXT_CHARS = 24_000

export const APP_GENERATOR_CONFIGURATION_ERROR =
  'App generation is not configured. Add a Groq API key (GROQ_API_KEY) to the server environment, then try again.'

const CONTINUATION_INSTRUCTION = `Your previous output was cut off before the HTML document was finished. Continue from exactly where it stopped. Output only the remaining raw HTML, CSS, or JavaScript that completes the app — no markdown fences, no explanations, no repetition of earlier code. End with </script></body></html>.`

// App generation runs only on the project's own Groq keys. Never fall back to
// Vercel AI Gateway models here, which would bill the Vercel account credits.
export function getAppHtmlModels(): AppHtmlModel[] {
  return getChatGroqModels(true)
}

function cleanContinuationFragment(raw: string) {
  let text = cleanGeneratedHtml(raw)
  text = text.replace(/^```[a-zA-Z]*\s*\n?/, '').replace(/\n?```\s*$/, '').trim()
  return text
}

function joinHtmlContinuation(html: string, fragment: string) {
  const maxOverlap = Math.min(500, html.length, fragment.length)
  for (let size = maxOverlap; size >= 16; size -= 1) {
    if (html.slice(-size) === fragment.slice(0, size)) {
      return html + fragment.slice(size)
    }
  }
  return html + fragment
}

async function runModel(model: AppHtmlModel, request: string, deadline: number): Promise<string> {
  const remainingForPrimary = deadline - Date.now()
  const primaryTimeout = Math.min(45_000, Math.max(10_000, remainingForPrimary - 10_000))

  const primary = await generateText({
    model,
    system: APP_HTML_SYSTEM_PROMPT,
    prompt: buildAppHtmlPrompt(request),
    maxOutputTokens: PRIMARY_MAX_TOKENS,
    temperature: 0.8,
    maxRetries: 0,
    abortSignal: AbortSignal.timeout(primaryTimeout),
  })

  let html = cleanGeneratedHtml(primary.text)
  if (!html) throw new Error('The app generator returned an empty response.')

  const truncated = primary.finishReason === 'length' || !isCompleteHtmlDocument(html)
  const continuationBudget = deadline - Date.now()
  if (truncated && continuationBudget > 8_000) {
    const context = html.length > CONTINUATION_CONTEXT_CHARS
      ? html.slice(-CONTINUATION_CONTEXT_CHARS)
      : html
    const continuation = await generateText({
      model,
      system: APP_HTML_SYSTEM_PROMPT,
      messages: [
        { role: 'user', content: buildAppHtmlPrompt(request) },
        { role: 'assistant', content: context },
        { role: 'user', content: CONTINUATION_INSTRUCTION },
      ],
      maxOutputTokens: CONTINUATION_MAX_TOKENS,
      temperature: 0.4,
      maxRetries: 0,
      abortSignal: AbortSignal.timeout(Math.min(20_000, continuationBudget - 2_000)),
    })
    const fragment = cleanContinuationFragment(continuation.text)
    if (fragment) html = joinHtmlContinuation(html, fragment)
  }

  return html
}

export async function generateProfessionalAppHtml(request: string): Promise<string> {
  const models = getAppHtmlModels()
  if (!models.length) throw new Error(APP_GENERATOR_CONFIGURATION_ERROR)

  const deadline = Date.now() + TOTAL_BUDGET_MS
  let lastError: unknown
  let fallbackHtml = ''

  for (const model of models) {
    if (deadline - Date.now() < 8_000) break
    try {
      const raw = await runModel(model, request, deadline)
      const html = prepareGeneratedAppHtml(raw)
      if (!html.toLowerCase().includes('<html') || html.length < 400) {
        throw new Error('The generated app was incomplete.')
      }
      if (html.includes(APP_IMAGE_BASE_PATH)) return html
      if (!fallbackHtml) fallbackHtml = html
    } catch (error) {
      lastError = error
    }
  }

  if (fallbackHtml) return fallbackHtml
  throw lastError instanceof Error ? lastError : new Error('The app could not be built right now.')
}
