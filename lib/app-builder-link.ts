import LZString from 'lz-string'

export type CatalogItem = {
  id: string
  title: string
  category: string
  price: number
  rating?: string
  badge?: string
  imageKey?: string
  description: string
}

export type CatalogSpec = {
  appName: string
  actionLabel?: string
  heroBadge?: string
  heroTitle?: string
  heroSubtitle?: string
  heroImageKey?: string
  items: CatalogItem[]
}

export type DecodedAppLink =
  | { type: 'html'; appName: string; html: string }
  | { type: 'catalog'; spec: CatalogSpec }
  | { type: 'legacy-html'; html: string }

export function decodeAppLink(hash: string): DecodedAppLink | null {
  const raw = LZString.decompressFromEncodedURIComponent(hash.replace(/^#/, ''))
  if (!raw) return null
  if (!raw.trim().startsWith('{')) return { type: 'legacy-html', html: raw }

  let value: unknown
  try {
    value = JSON.parse(raw)
  } catch {
    return null
  }

  if (!value || typeof value !== 'object' || !('appName' in value) || typeof value.appName !== 'string') return null
  if ('html' in value && typeof value.html === 'string' && value.html.length <= 1_000_000) {
    return { type: 'html', appName: value.appName, html: value.html }
  }
  if ('items' in value && Array.isArray(value.items)) return { type: 'catalog', spec: value as CatalogSpec }
  return null
}
