const fallbackProductionOrigin = 'https://www.infinitycoders-ai.cv'

function getProductionOrigin() {
  const configuredHost = process.env.VERCEL_PROJECT_PRODUCTION_URL
  if (!configuredHost) return fallbackProductionOrigin

  try {
    if (configuredHost.includes('://') && !configuredHost.startsWith('https://')) {
      return fallbackProductionOrigin
    }

    const configuredUrl = new URL(
      configuredHost.startsWith('https://') ? configuredHost : `https://${configuredHost}`,
    )
    if (
      configuredUrl.protocol !== 'https:' ||
      configuredUrl.username ||
      configuredUrl.password ||
      configuredUrl.pathname !== '/' ||
      configuredUrl.search ||
      configuredUrl.hash
    ) {
      return fallbackProductionOrigin
    }

    return configuredUrl.origin
  } catch {
    return fallbackProductionOrigin
  }
}

export function getPasswordResetRedirectUrl() {
  return new URL('/reset-password', getProductionOrigin()).toString()
}
