export const portfolioProjectFileMaxBytes = 4 * 1024 * 1024

export const portfolioProjectFileExtensions = [
  'zip',
  'html', 'htm', 'css',
  'js', 'mjs', 'cjs', 'jsx', 'ts', 'tsx',
  'py', 'java', 'c', 'h', 'cpp', 'hpp', 'cs', 'go', 'rb', 'php', 'kt', 'swift', 'rs', 'dart', 'lua', 'sql', 'r', 'scala', 'pl',
  'vue', 'svelte', 'json', 'md', 'txt', 'xml', 'yml', 'yaml', 'toml', 'sh', 'bat',
] as const

export const portfolioProjectAccept = portfolioProjectFileExtensions.map((extension) => `.${extension}`).join(',')

export function getPortfolioProjectExtension(fileName: string) {
  const trimmed = fileName.trim()
  const dotIndex = trimmed.lastIndexOf('.')
  if (dotIndex <= 0 || dotIndex === trimmed.length - 1) return ''
  return trimmed.slice(dotIndex + 1).toLowerCase()
}

export function isAllowedPortfolioProjectExtension(extension: string) {
  return (portfolioProjectFileExtensions as readonly string[]).includes(extension.trim().toLowerCase())
}

export function isAllowedPortfolioProjectFileName(fileName: string) {
  return isAllowedPortfolioProjectExtension(getPortfolioProjectExtension(fileName))
}

export function sanitizePortfolioProjectFileName(fileName: string) {
  const baseName = fileName.split(/[\\/]/).pop() ?? ''
  const cleaned = baseName.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 180)
  return cleaned || 'project-files.zip'
}

export function isPortfolioProjectFileType(value: string): value is 'application/zip' | 'text/plain' {
  return value === 'application/zip' || value === 'text/plain'
}

export function validatePortfolioProjectFile(bytes: Uint8Array, fileName: string) {
  const extension = getPortfolioProjectExtension(fileName)
  if (!extension || !isAllowedPortfolioProjectExtension(extension) || bytes.length === 0) return null

  if (extension === 'zip') {
    const isZip = bytes.length >= 4
      && bytes[0] === 0x50
      && bytes[1] === 0x4b
      && (bytes[2] === 0x03 || bytes[2] === 0x05 || bytes[2] === 0x07)
      && (bytes[3] === 0x04 || bytes[3] === 0x06 || bytes[3] === 0x08)
    return isZip ? { extension, fileType: 'application/zip' as const } : null
  }

  if (bytes.includes(0)) return null
  try {
    new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    return null
  }
  return { extension, fileType: 'text/plain' as const }
}

export function getPortfolioProjectFileTypeLabel(fileType: string | undefined | null, fileName?: string | null) {
  if (fileType === 'application/zip') return 'ZIP'
  const extension = fileName ? getPortfolioProjectExtension(fileName) : ''
  return extension ? extension.toUpperCase() : 'Code file'
}

export function getPortfolioProjectContentDisposition(fileName: string) {
  const safeName = sanitizePortfolioProjectFileName(fileName)
  const asciiFallback = safeName.replace(/[^\x20-\x7e]/g, '_').replace(/["\\]/g, '_')
  const encoded = encodeURIComponent(safeName).replace(/['()*]/g, (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`)
  return `attachment; filename="${asciiFallback}"; filename*=UTF-8''${encoded}`
}
