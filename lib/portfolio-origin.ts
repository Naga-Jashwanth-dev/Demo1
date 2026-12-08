export const productionPortfolioOrigin = 'https://www.infinitycoders-ai.cv'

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
  const request = new URL(requestUrl)
  const hostname = request.hostname.toLowerCase()
  const isAgentDomain = hostname === 'infinitycoders-ai.cv' || hostname === 'www.infinitycoders-ai.cv'
  const deploymentHost = isAgentDomain || environment.VERCEL_ENV === 'production'
    ? productionPortfolioOrigin
    : environment.VERCEL_URL?.trim() || environment.VERCEL_PROJECT_PRODUCTION_URL?.trim()
  const originCandidate = deploymentHost
    ? deploymentHost.startsWith('http') ? deploymentHost : `https://${deploymentHost}`
    : request.origin

  try {
    const url = new URL(originCandidate)
    const normalizedHostname = url.hostname.toLowerCase()
    const isLocalhost = normalizedHostname === 'localhost'
      || normalizedHostname === '127.0.0.1'
      || normalizedHostname === '[::1]'
      || normalizedHostname.endsWith('.localhost')
    if (url.protocol !== 'https:' || isLocalhost) return null
    return url.origin
  } catch {
    return null
  }
}
