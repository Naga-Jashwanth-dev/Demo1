export const libraryDocumentFormatLabels = {
  pdf: 'PDF document',
  txt: 'Plain text',
  docx: 'Word document',
  xlsx: 'Excel workbook',
  pptx: 'PowerPoint presentation',
} as const

export type LibraryDocumentFormat = keyof typeof libraryDocumentFormatLabels

export type LibraryDocument = {
  id: string
  filename: string
  format: LibraryDocumentFormat
  formatLabel: string
  downloadUrl: string
  createdAt: string
}

export type LibraryPortfolio = {
  id: string
  slug: string
  name: string
  title: string
  templateName: string
  location: string | null
  published: boolean
  publicUrl: string | null
  createdAt: string
}

export type LibraryResume = {
  id: string
  title: string
  atsScore: number | null
  createdAt: string
  updatedAt: string
}

export type LibraryResponse = {
  documents: LibraryDocument[]
  portfolios: LibraryPortfolio[]
  resumes: LibraryResume[]
}

export function resolveLibraryDocumentFormat(value: unknown): LibraryDocumentFormat | null {
  if (typeof value !== 'string') return null
  const normalized = value.trim().toLowerCase()
  if (normalized === 'text') return 'txt'
  if (normalized === 'word') return 'docx'
  if (normalized === 'excel') return 'xlsx'
  if (normalized === 'powerpoint') return 'pptx'
  return Object.hasOwn(libraryDocumentFormatLabels, normalized) ? normalized as LibraryDocumentFormat : null
}

export function inferLibraryDocumentFormat(filename: unknown, url: unknown): LibraryDocumentFormat | null {
  const source = typeof filename === 'string' && filename ? filename : typeof url === 'string' ? url : ''
  const extension = source.toLowerCase().match(/\.(pdf|txt|docx|xlsx|pptx)(?:$|[?#])/)?.[1]
  return extension ? extension as LibraryDocumentFormat : null
}

export function getLibraryBlobUrl(value: unknown): string | null {
  if (typeof value !== 'string') return null
  try {
    const url = new URL(value)
    if (url.protocol !== 'https:' || !url.hostname.endsWith('.blob.vercel-storage.com')) return null
    return url.toString()
  } catch {
    return null
  }
}
