export function getGeneratedAppPreviewOrigin(environment: Record<string, string | undefined> = process.env) {
  if (environment.VERCEL_ENV !== 'production') return null
  const value = environment.VERCEL_URL?.trim()
  if (!value) return null

  try {
    const url = new URL(value.includes('://') ? value : `https://${value}`)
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
    return url.origin
  } catch {
    return null
  }
}

export class PublicGeneratedAppAccessError extends Error {
  readonly status: number

  constructor(status: number) {
    super('The generated app deployment could not be made public.')
    this.name = 'PublicGeneratedAppAccessError'
    this.status = status
  }
}

export async function makeGeneratedProjectPublic(
  deployment: { projectId?: unknown; teamId?: unknown },
  token: string,
  fetchImplementation: typeof fetch = fetch,
) {
  const projectId = deployment.projectId
  const teamId = deployment.teamId
  if (typeof projectId !== 'string' || !/^prj_[A-Za-z0-9]+$/.test(projectId)) {
    throw new Error('The generated deployment did not include a valid Vercel project ID.')
  }

  const url = new URL(`https://api.vercel.com/v9/projects/${encodeURIComponent(projectId)}`)
  if (typeof teamId === 'string' && /^team_[A-Za-z0-9]+$/.test(teamId)) url.searchParams.set('teamId', teamId)

  const response = await fetchImplementation(url, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ passwordProtection: null, ssoProtection: null }),
    cache: 'no-store',
    signal: AbortSignal.timeout(10_000),
  })
  if (!response.ok) throw new PublicGeneratedAppAccessError(response.status)
}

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
