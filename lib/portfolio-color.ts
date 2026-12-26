export const DEFAULT_PORTFOLIO_COLOR = '#b85e42'
export const PORTFOLIO_COLOR_PATTERN = /^#[\da-fA-F]{6}$/

export const PORTFOLIO_COLOR_PRESETS = [
  { name: 'Terracotta', color: '#b85e42' },
  { name: 'Ocean', color: '#2f6f78' },
  { name: 'Forest', color: '#4d7554' },
  { name: 'Indigo', color: '#5b62a8' },
  { name: 'Plum', color: '#8a5378' },
] as const

const PORTFOLIO_COLOR_WORDS: Array<{ pattern: RegExp; color: string }> = [
  { pattern: /\b(?:blue|teal|cyan|ocean)\b/i, color: '#2f6f78' },
  { pattern: /\b(?:green|forest|sage)\b/i, color: '#4d7554' },
  { pattern: /\b(?:purple|plum|pink|magenta)\b/i, color: '#8a5378' },
  { pattern: /\b(?:indigo|navy)\b/i, color: '#5b62a8' },
  { pattern: /\b(?:red|orange|gold|yellow|terracotta)\b/i, color: '#b85e42' },
]

export function isValidPortfolioColor(value: string) {
  return PORTFOLIO_COLOR_PATTERN.test(value)
}

export function getPromptPortfolioColor(note: string): string | null {
  const preset = PORTFOLIO_COLOR_PRESETS.find(({ name }) => new RegExp(`\\b${name}\\b`, 'i').test(note))
  if (preset) return preset.color
  const hex = note.match(/#[\da-fA-F]{6}/)?.[0]
  if (hex) return hex.toLowerCase()
  return PORTFOLIO_COLOR_WORDS.find(({ pattern }) => pattern.test(note))?.color ?? null
}

export function resolvePortfolioThemeColor(note: string, selectedColor: string, colorChosenByUser: boolean): string {
  const selection = selectedColor.trim()
  if (colorChosenByUser) return selection.toLowerCase()
  return getPromptPortfolioColor(note) ?? selection
}
