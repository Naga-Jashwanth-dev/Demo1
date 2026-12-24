import { createHash, randomUUID } from 'node:crypto'

const extensionByMimeType: Record<string, string> = {
  'application/pdf': 'pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
}

export function getPortfolioCertificatePrefix(ownerUserId: string, portfolioId: string) {
  const ownerHash = createHash('sha256').update(ownerUserId).digest('hex')
  return `portfolio-certificates/${ownerHash}/${portfolioId}/`
}

export function createPortfolioCertificatePath(ownerUserId: string, portfolioId: string, mimeType: string) {
  const extension = extensionByMimeType[mimeType]
  if (!extension) throw new Error('Unsupported certificate document type.')
  return `${getPortfolioCertificatePrefix(ownerUserId, portfolioId)}${randomUUID()}.${extension}`
}

export function isOwnedPortfolioCertificatePath(ownerUserId: string, portfolioId: string, pathname: string) {
  const prefix = getPortfolioCertificatePrefix(ownerUserId, portfolioId)
  return pathname.startsWith(prefix) && /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}\.(?:pdf|docx|jpg|png|webp)$/i.test(pathname.slice(prefix.length))
}
