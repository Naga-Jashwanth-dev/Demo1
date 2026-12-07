export function getPublicGeneratedAppDestination(value: string | null | undefined) {
  if (!value) return null

  try {
    const url = new URL(value)
    if (
      url.protocol !== 'https:'
      || url.username
      || url.password
      || url.port
      || url.pathname !== '/'
      || url.search
      || url.hash
      || !url.hostname.toLowerCase().endsWith('.vercel.app')
    ) return null
    return url.toString()
  } catch {
    return null
  }
}
