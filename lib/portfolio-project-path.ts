import { createHash, randomUUID } from 'node:crypto'
import { isAllowedPortfolioProjectExtension } from '@/lib/portfolio-project-files'

export function getPortfolioProjectPrefix(ownerUserId: string, portfolioId: string) {
  const ownerHash = createHash('sha256').update(ownerUserId).digest('hex')
  return `portfolio-projects/${ownerHash}/${portfolioId}/`
}

export function createPortfolioProjectPath(ownerUserId: string, portfolioId: string, extension: string) {
  const safeExtension = extension.trim().toLowerCase()
  if (!isAllowedPortfolioProjectExtension(safeExtension)) throw new Error('Unsupported project file type.')
  return `${getPortfolioProjectPrefix(ownerUserId, portfolioId)}${randomUUID()}.${safeExtension}`
}

export function isOwnedPortfolioProjectPath(ownerUserId: string, portfolioId: string, pathname: string) {
  const prefix = getPortfolioProjectPrefix(ownerUserId, portfolioId)
  if (!pathname.startsWith(prefix)) return false
  const match = /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}\.([a-z0-9]+)$/i.exec(pathname.slice(prefix.length))
  return Boolean(match && isAllowedPortfolioProjectExtension(match[1]))
}
