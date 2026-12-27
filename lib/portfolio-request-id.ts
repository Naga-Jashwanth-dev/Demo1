const portfolioRequestIdPattern = /^[A-Za-z0-9_-]{8,80}$/

export function parsePortfolioRequestId(value: unknown) {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  return portfolioRequestIdPattern.test(trimmed) ? trimmed : null
}
