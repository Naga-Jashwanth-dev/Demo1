export const DEFAULT_PORTFOLIO_COLOR = '#b85e42'
export const PORTFOLIO_COLOR_PATTERN = /^#[\da-fA-F]{6}$/

export const PORTFOLIO_COLOR_PRESETS = [
  { name: 'Terracotta', color: '#b85e42' },
  { name: 'Ocean', color: '#2f6f78' },
  { name: 'Forest', color: '#4d7554' },
  { name: 'Indigo', color: '#5b62a8' },
  { name: 'Plum', color: '#8a5378' },
] as const

export function isValidPortfolioColor(value: string) {
  return PORTFOLIO_COLOR_PATTERN.test(value)
}

export function resolvePortfolioThemeColor(selectedColor: string, colorChosenByUser: boolean, templateDefaultColor: string): string {
  const selection = selectedColor.trim()
  if (colorChosenByUser) return selection.toLowerCase()
  return templateDefaultColor.toLowerCase()
}
