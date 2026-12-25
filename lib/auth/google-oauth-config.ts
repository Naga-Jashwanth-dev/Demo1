const googleClientIdPattern = /^\d+-[a-z0-9]+\.apps\.googleusercontent\.com$/i

export type GoogleOAuthConfig = {
  clientId: string
  clientSecret: string
}

function normalizeCredential(value: string | undefined) {
  const trimmed = value?.trim() ?? ''
  return trimmed.replace(/^(['"])([\s\S]*)\1$/, '$2').trim()
}

export function getGoogleOAuthConfig(
  environment: Record<string, string | undefined> = process.env,
): GoogleOAuthConfig | null {
  const clientId = normalizeCredential(environment.GOOGLE_CLIENT_ID)
  const clientSecret = normalizeCredential(environment.GOOGLE_CLIENT_SECRET)
  if (!googleClientIdPattern.test(clientId) || !clientSecret) return null
  return { clientId, clientSecret }
}

function firstHeaderValue(value: string | null) {
  return value?.split(',')[0]?.trim() ?? ''
}

function isValidHost(value: string) {
  if (!value || value.length > 255) return false
  return /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)*[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?::\d{1,5})?$/i.test(value)
}

/**
 * Resolves the public origin the browser is using so Google's redirect URI matches
 * the domain the request actually arrived on (custom domain, preview host, localhost).
 * Reverse proxies pass that host in forwarded headers, while `request.url` can carry
 * an internal host.
 */
export function getRequestOrigin(request: Pick<Request, 'url' | 'headers'>) {
  const requestUrl = new URL(request.url)
  const forwardedHost = firstHeaderValue(request.headers.get('x-forwarded-host'))
  const hostHeader = firstHeaderValue(request.headers.get('host'))
  const host = [forwardedHost, hostHeader].find(isValidHost) ?? requestUrl.host

  const forwardedProto = firstHeaderValue(request.headers.get('x-forwarded-proto'))
  const isLoopback = /^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i.test(host)
  const protocol = isLoopback
    ? requestUrl.protocol.replace(':', '')
    : forwardedProto === 'http'
      ? 'http'
      : 'https'

  return `${protocol}://${host}`
}
