const productionOrigin = 'https://www.infinitycoders-ai.cv'

export function getPasswordResetRedirectUrl(currentUrl: string) {
  new URL(currentUrl)
  return new URL('/reset-password', productionOrigin).toString()
}
