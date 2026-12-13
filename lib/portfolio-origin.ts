export const productionPortfolioOrigin = 'https://www.infinitycoders-ai.cv'

export function getGeneratedAppShareUrl(appId: string) {
  return new URL(`/apps/${encodeURIComponent(appId)}`, productionPortfolioOrigin).toString()
}

export function getPublicPortfolioUrl(
  slug: string,
  requestUrl: string,
  environment: Record<string, string | undefined> = process.env,
) {
  const origin = getPublicPortfolioOrigin(requestUrl, environment)
  return origin ? new URL(`/${encodeURIComponent(slug)}`, origin).toString() : null
}

export function getPublicPortfolioOrigin(
  requestUrl: string,
  environment: Record<string, string | undefined> = process.env,
) {
  try {
    const request = new URL(requestUrl)
    const hostname = request.hostname.toLowerCase()
    const isLocalhost = hostname === 'localhost'
      || hostname === '127.0.0.1'
      || hostname === '[::1]'
      || hostname.endsWith('.localhost')

    if (isLocalhost && environment.VERCEL_ENV !== 'production') return null
    return productionPortfolioOrigin
  } catch {
    return null
  }
}
