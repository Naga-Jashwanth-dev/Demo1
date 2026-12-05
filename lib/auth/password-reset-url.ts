const productionOrigin = 'https://www.infinitycoders-ai.cv'

function isLocalhost(hostname: string) {
  const normalizedHostname = hostname.toLowerCase()

  return normalizedHostname === 'localhost'
    || normalizedHostname === '127.0.0.1'
    || normalizedHostname === '[::1]'
    || normalizedHostname.endsWith('.localhost')
}

export function getPasswordResetRedirectUrl(currentUrl: string) {
  const current = new URL(currentUrl)
  const origin = isLocalhost(current.hostname) ? productionOrigin : current.origin

  return new URL('/reset-password', origin).toString()
}
