import { Analytics } from '@vercel/analytics/next'
import { ClerkProvider } from '@clerk/nextjs'
import type { Metadata, Viewport } from 'next'
import { AppLoadingGate } from '@/components/app-loading-gate'
import { productionPortfolioOrigin } from '@/lib/portfolio-origin'
import '../node_modules/katex/dist/katex.min.css'
import './globals.css'

export const metadata: Metadata = {
  metadataBase: new URL(productionPortfolioOrigin),
  title: 'Infinity Coders — AI Portfolio & Workspace',
  description: 'Infinity Coders AI helps you build a polished portfolio and work with AI across visual media, audio, video, software development, and documents.',
  openGraph: {
    siteName: 'Infinity Coders',
  },
  generator: 'v0.app',
  icons: {
    icon: '/agent-logo-circular.png',
    apple: '/apple-icon.png',
  },
}

export const viewport: Viewport = {
  colorScheme: 'light',
  themeColor: '#f8f9fb',
  viewportFit: 'cover',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" className="bg-background">
      <body className="antialiased">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              '@context': 'https://schema.org',
              '@graph': [
                {
                  '@type': 'Organization',
                  '@id': `${productionPortfolioOrigin}/#organization`,
                  name: 'Infinity Coders',
                  alternateName: 'INFINITY CODERS AI',
                  url: productionPortfolioOrigin,
                },
                {
                  '@type': 'WebSite',
                  '@id': `${productionPortfolioOrigin}/#website`,
                  name: 'Infinity Coders',
                  alternateName: 'INFINITY CODERS AI',
                  url: productionPortfolioOrigin,
                  publisher: { '@id': `${productionPortfolioOrigin}/#organization` },
                },
              ],
            }),
          }}
        />
        <ClerkProvider>
          <AppLoadingGate>{children}</AppLoadingGate>
          {process.env.NODE_ENV === 'production' && <Analytics />}
        </ClerkProvider>
      </body>
    </html>
  )
}
