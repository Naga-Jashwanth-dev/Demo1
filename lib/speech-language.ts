const scriptLocales: Array<{ pattern: RegExp; locale: string }> = [
  { pattern: /\p{Script=Telugu}/u, locale: 'te-IN' },
  { pattern: /\p{Script=Tamil}/u, locale: 'ta-IN' },
  { pattern: /\p{Script=Kannada}/u, locale: 'kn-IN' },
  { pattern: /\p{Script=Malayalam}/u, locale: 'ml-IN' },
  { pattern: /\p{Script=Bengali}/u, locale: 'bn-IN' },
  { pattern: /\p{Script=Gurmukhi}/u, locale: 'pa-IN' },
  { pattern: /\p{Script=Gujarati}/u, locale: 'gu-IN' },
  { pattern: /\p{Script=Oriya}/u, locale: 'or-IN' },
  { pattern: /\p{Script=Sinhala}/u, locale: 'si-LK' },
  { pattern: /\p{Script=Thai}/u, locale: 'th-TH' },
  { pattern: /\p{Script=Lao}/u, locale: 'lo-LA' },
  { pattern: /\p{Script=Khmer}/u, locale: 'km-KH' },
  { pattern: /\p{Script=Myanmar}/u, locale: 'my-MM' },
  { pattern: /\p{Script=Hangul}/u, locale: 'ko-KR' },
  { pattern: /[\u3040-\u30ff]/u, locale: 'ja-JP' },
  { pattern: /\p{Script=Hebrew}/u, locale: 'he-IL' },
  { pattern: /\p{Script=Arabic}/u, locale: 'ar-SA' },
  { pattern: /\p{Script=Greek}/u, locale: 'el-GR' },
]

const romanizedLanguageHints: Array<{ pattern: RegExp; locale: string }> = [
  { pattern: /\b(?:nenu|naaku|naku|meeru|meeku|miku|ela|undi|unnaru|unnava|unara|bagunnava|bagunnara|baagunnava|baagunnara|sahayam|cheyagalanu|kavali|ledu|andi|cheppandi|cheppu|matladava|maatladava|telugu|enti|enduku|chesa|chestunna|thinnava|tinnava|em\s+chesthunnav(?:u)?|em\s+chేస్తున్నావు|chestunnav(?:u)?|chesav|vastunnav(?:u)?|ekkada|eppudu|enduku|ledu|avunu|kaadu|baagundi|bagundi)\b/i, locale: 'te-IN' },

  { pattern: /\b(?:namaste|aap|kaise|kya|nahi|dhanyavaad|kripya|hai)\b/i, locale: 'hi-IN' },
  { pattern: /[¿¡ñ]|\b(?:hola|gracias|buenos|buenas|quiero|puedes|español|por favor)\b/i, locale: 'es-ES' },
  { pattern: /[àâçéèêëîïôùûüÿœ]|\b(?:bonjour|merci|vous|nous|avec|français|s'il vous plaît)\b/i, locale: 'fr-FR' },
  { pattern: /[äöüß]|\b(?:hallo|danke|bitte|nicht|deutsch|guten tag)\b/i, locale: 'de-DE' },
  { pattern: /[ãõç]|\b(?:olá|obrigado|obrigada|você|português|tudo bem)\b/i, locale: 'pt-BR' },
  { pattern: /\b(?:ciao|grazie|prego|buongiorno|italiano|per favore)\b/i, locale: 'it-IT' },
  { pattern: /[ğışçöü]|\b(?:merhaba|teşekkür|lütfen|türkçe)\b/i, locale: 'tr-TR' },
  { pattern: /[ăâđêôơư]|\b(?:xin chào|cảm ơn|tiếng việt|không)\b/i, locale: 'vi-VN' },
  { pattern: /\b(?:halo|terima kasih|bahasa indonesia|saya|tidak)\b/i, locale: 'id-ID' },
]

function canonicalLocale(locale: string) {
  try {
    return Intl.getCanonicalLocales(locale)[0] ?? 'en-US'
  } catch {
    return 'en-US'
  }
}

export function getVoicesForLocale<T extends { lang: string }>(voices: T[], locale: string) {
  const language = locale.split('-')[0].toLowerCase()
  const localizedVoices = voices.filter((voice) => voice.lang.toLowerCase().split('-')[0] === language)
  const exactLocaleVoices = localizedVoices.filter((voice) => voice.lang.toLowerCase() === locale.toLowerCase())
  return exactLocaleVoices.length ? exactLocaleVoices : localizedVoices
}

export function detectSpeechLocale(text: string, fallbackLocale = 'en-US') {
  const fallback = canonicalLocale(fallbackLocale)
  if (!text.trim()) return fallback

  if (/[\u067e\u0686\u0698\u06af]/u.test(text)) return 'fa-IR'
  if (/[\u0679\u0688\u0691\u06ba\u06be]/u.test(text)) return 'ur-PK'
  if (/[\u0900-\u097f]/u.test(text)) return ['hi', 'mr', 'ne'].includes(fallback.split('-')[0].toLowerCase()) ? fallback : 'hi-IN'
  if (/[\u0400-\u04ff]/u.test(text)) {
    if (/[іїєґ]/iu.test(text)) return 'uk-UA'
    return ['ru', 'uk', 'bg', 'sr', 'mk'].includes(fallback.split('-')[0].toLowerCase()) ? fallback : 'ru-RU'
  }
  if (/[\u4e00-\u9fff]/u.test(text) && !/[\u3040-\u30ff]/u.test(text)) {
    return fallback.toLowerCase().startsWith('zh') ? fallback : 'zh-CN'
  }

  const scriptMatch = scriptLocales.find(({ pattern }) => pattern.test(text))
  if (scriptMatch) return scriptMatch.locale

  const romanizedMatch = romanizedLanguageHints.find(({ pattern }) => pattern.test(text))
  if (romanizedMatch) return romanizedMatch.locale

  return fallback
}

const greetingPattern = /^(?:hi|hello|hey|howdy)[.!?]*$/i
const neutralMessagePattern = /^(?:hi|hello|hey|howdy|ok|okay|sure|thanks|thank you|thx|hmm|yes|no)[.!?]*$/i

function isNeutralMessage(value: string) {
  return neutralMessagePattern.test(value.trim())
}

function getLanguageName(locale: string) {
  return new Intl.DisplayNames(['en'], { type: 'language' }).of(locale.split('-')[0]) ?? 'English'
}

export function getChatResponseLanguageInstruction(message: string, previousUserMessages: string[] = []) {
  const translationTarget = message.match(/\b(?:translate|translation)\b[\s\S]{0,100}?\b(?:to|into|in)\s+(telugu|hindi|english|tamil|kannada|malayalam|spanish|french|german)\b|\b(?:english|telugu|hindi|tamil|kannada|malayalam)\s+to\s+(english|telugu|hindi|tamil|kannada|malayalam)\b/i)
  const requestedLanguage = (translationTarget?.[1] ?? translationTarget?.[2])?.toLowerCase()
  const languageLocales: Record<string, string> = {
    telugu: 'te-IN', hindi: 'hi-IN', english: 'en-US', tamil: 'ta-IN', kannada: 'kn-IN',
    malayalam: 'ml-IN', spanish: 'es-ES', french: 'fr-FR', german: 'de-DE',
  }
  let languageSample = message.trim()
  const isNeutralMessageNow = isNeutralMessage(languageSample)

  if (!requestedLanguage && isNeutralMessageNow && !greetingPattern.test(languageSample)) {
    languageSample = [...previousUserMessages].reverse().find((previousMessage) => {
      const trimmed = previousMessage.trim()
      return trimmed.length > 0 && !isNeutralMessage(trimmed)
    })?.trim() ?? ''
  }

  const isFirstGreeting = !requestedLanguage && !languageSample && greetingPattern.test(message.trim())
  const locale = requestedLanguage
    ? languageLocales[requestedLanguage] ?? 'en-US'
    : isFirstGreeting
      ? 'te-IN'
      : languageSample
        ? detectSpeechLocale(languageSample, 'en-US')
        : 'en-US'
  const languageName = getLanguageName(locale)
  const explicitlyRomanized = /\b(?:romanized|romanised|whatsapp\s+style|latin\s+script)\b/i.test(message)
  const isLatinScript = requestedLanguage
    ? requestedLanguage === 'english'
    : /\p{Script=Latin}/u.test(languageSample)
  const scriptInstruction = locale === 'te-IN' && explicitlyRomanized
    ? 'Latin script with natural WhatsApp-style Romanized Telugu'
    : locale === 'te-IN' && isFirstGreeting
      ? 'Telugu script'
      : isLatinScript
        ? locale === 'te-IN' ? 'Latin script with natural WhatsApp-style Romanized Telugu' : 'the same Latin script used in the message'
        : 'the language’s native script'

  return `RESPONSE LANGUAGE: Reply in ${languageName} using ${scriptInstruction}. Match the user’s language and writing style; do not switch to English unless the user asks.`
}
