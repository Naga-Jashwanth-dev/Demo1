export const portfolioCertificateMaxBytes = 4 * 1024 * 1024

export const portfolioCertificateMimeTypes = {
  'application/pdf': { extension: 'pdf', label: 'PDF' },
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': { extension: 'docx', label: 'DOCX' },
  'image/jpeg': { extension: 'jpg', label: 'Image' },
  'image/png': { extension: 'png', label: 'Image' },
  'image/webp': { extension: 'webp', label: 'Image' },
} as const

export type PortfolioCertificateMimeType = keyof typeof portfolioCertificateMimeTypes

export const portfolioCertificateAccept = '.pdf,.docx,.jpg,.jpeg,.png,.webp'

const allowedCertificateExtensions = ['pdf', 'docx', 'jpg', 'jpeg', 'png', 'webp']

export function isPortfolioCertificateMimeType(value: string): value is PortfolioCertificateMimeType {
  return Object.prototype.hasOwnProperty.call(portfolioCertificateMimeTypes, value)
}

export function isAllowedPortfolioCertificateFileName(fileName: string) {
  const extension = fileName.split('.').pop()?.toLowerCase()
  return Boolean(extension && allowedCertificateExtensions.includes(extension))
}

export function detectPortfolioCertificateMimeType(bytes: Uint8Array, fileName = ''): PortfolioCertificateMimeType | null {
  if (bytes.length >= 5 && bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46 && bytes[4] === 0x2d) {
    return 'application/pdf'
  }

  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg'

  const isPng = bytes.length >= 8
    && bytes[0] === 0x89
    && bytes[1] === 0x50
    && bytes[2] === 0x4e
    && bytes[3] === 0x47
    && bytes[4] === 0x0d
    && bytes[5] === 0x0a
    && bytes[6] === 0x1a
    && bytes[7] === 0x0a
  if (isPng) return 'image/png'

  const isWebp = bytes.length >= 12
    && bytes[0] === 0x52
    && bytes[1] === 0x49
    && bytes[2] === 0x46
    && bytes[3] === 0x46
    && bytes[8] === 0x57
    && bytes[9] === 0x45
    && bytes[10] === 0x42
    && bytes[11] === 0x50
  if (isWebp) return 'image/webp'

  const isZip = bytes.length >= 4
    && bytes[0] === 0x50
    && bytes[1] === 0x4b
    && (bytes[2] === 0x03 || bytes[2] === 0x05 || bytes[2] === 0x07)
    && (bytes[3] === 0x04 || bytes[3] === 0x06 || bytes[3] === 0x08)
  if (isZip && /\.docx$/i.test(fileName.trim())) {
    return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  }

  return null
}

export function sanitizePortfolioCertificateFileName(fileName: string) {
  const baseName = fileName.split(/[\\/]/).pop() ?? ''
  const cleaned = baseName.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 180)
  return cleaned || 'certificate'
}

export function getPortfolioCertificateTypeLabel(mimeType: string | undefined | null) {
  if (mimeType && isPortfolioCertificateMimeType(mimeType)) return portfolioCertificateMimeTypes[mimeType].label
  return 'Document'
}

export function isInlinePortfolioCertificateMimeType(mimeType: string) {
  return mimeType !== 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
}

export function getPortfolioCertificateContentDisposition(fileName: string, mimeType: string) {
  const safeName = sanitizePortfolioCertificateFileName(fileName)
  const asciiFallback = safeName.replace(/[^\x20-\x7e]/g, '_').replace(/["\\]/g, '_')
  const encoded = encodeURIComponent(safeName).replace(/['()*]/g, (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`)
  const disposition = isInlinePortfolioCertificateMimeType(mimeType) ? 'inline' : 'attachment'
  return `${disposition}; filename="${asciiFallback}"; filename*=UTF-8''${encoded}`
}
