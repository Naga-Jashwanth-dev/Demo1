export const THEME_COOKIE = 'infinity-coders-theme'
export const DEFAULT_THEME = 'dark' as const
export type Theme = 'dark' | 'light'

export const THEME_COLORS: Record<Theme, string> = {
  dark: '#1b1b1d',
  light: '#f3f7fc',
}
