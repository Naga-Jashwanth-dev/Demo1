import { createHash, randomBytes } from 'node:crypto'

const extensionByMimeType: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
}

export function getPortfolioPortraitPrefix(userId: string) {
  const ownerHash = createHash('sha256').update(userId).digest('hex')
  return `candidate-portraits/${ownerHash}/`
}

export function createPortfolioPortraitPath(userId: string, mimeType: string) {
  const extension = extensionByMimeType[mimeType]
  if (!extension) throw new Error('Unsupported portrait image type.')
  return `${getPortfolioPortraitPrefix(userId)}${randomBytes(18).toString('hex')}.${extension}`
}

export function isOwnedPortfolioPortraitPath(userId: string, pathname: string) {
  const prefix = getPortfolioPortraitPrefix(userId)
  return pathname.startsWith(prefix) && /^[\da-f]{36}\.(?:jpg|png|webp)$/i.test(pathname.slice(prefix.length))
}
