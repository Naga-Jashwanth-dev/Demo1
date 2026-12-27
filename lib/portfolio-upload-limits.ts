export const portfolioResumeMaxBytes = 3 * 1024 * 1024
export const portfolioPortraitMaxBytes = 3 * 1024 * 1024
export const portfolioPortraitSourceMaxBytes = 15 * 1024 * 1024
// Extracted resume text is sent to the AI providers and stored with the
// portfolio, so very long documents are capped instead of overflowing a model.
export const portfolioResumePromptMaxChars = 24_000
export const portfolioResumeSourceMaxChars = 40_000

export const portfolioPortraitMimeTypes = ['image/jpeg', 'image/png', 'image/webp'] as const

const portfolioPortraitFilePattern = /\.(?:jpe?g|png|webp)$/i

export function isSupportedPortfolioPortraitFile(file: Pick<File, 'name' | 'type' | 'size'>) {
  return file.size > 0
    && file.size <= portfolioPortraitSourceMaxBytes
    && (portfolioPortraitMimeTypes.includes(file.type as (typeof portfolioPortraitMimeTypes)[number]) || portfolioPortraitFilePattern.test(file.name))
}

export function getPortfolioPortraitMimeType(bytes: Uint8Array) {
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

  return null
}
