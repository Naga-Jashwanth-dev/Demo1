export function getPortfolioPreviewPath(portfolioId: string) {
  return `/portfolio-preview/${encodeURIComponent(portfolioId)}`
}
