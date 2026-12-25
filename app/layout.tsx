import { Analytics } from '@vercel/analytics/next'
import type { Metadata, Viewport } from 'next'
import { Manrope, Noto_Sans_Telugu, Playfair_Display } from 'next/font/google'
import { AppLoadingGate } from '@/components/app-loading-gate'
import { AppProviders } from '@/components/app-providers'
import { productionPortfolioOrigin } from '@/lib/portfolio-origin'
import '../node_modules/katex/dist/katex.min.css'
import './globals.css'

const notoSansTelugu = Noto_Sans_Telugu({
  subsets: ['latin', 'telugu'],
  weight: ['400', '500', '600', '700'],
  display: 'swap',
  variable: '--font-telugu',
})

const playfairDisplay = Playfair_Display({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  style: ['normal', 'italic'],
  display: 'swap',
  variable: '--font-display',
})

const manrope = Manrope({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  display: 'swap',
  variable: '--font-neural-ui',
})

export const metadata: Metadata = {
  metadataBase: new URL(productionPortfolioOrigin),
  title: 'Infinity Coders — AI Portfolio & Workspace',
  description: 'Infinity Coders AI helps you build a polished portfolio and work with AI across visual media, audio, video, software development, and documents.',
  openGraph: {
    siteName: 'Infinity Coders',
  },
    icons: {
    icon: '/agent-logo-circular.png',
    shortcut: '/agent-logo-circular.png',
    apple: '/agent-logo-circular.png',
  },
}

export const viewport: Viewport = {
  colorScheme: 'light',
  themeColor: '#f3f7fc',
  viewportFit: 'cover',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" className="bg-background">
      <body className={`antialiased ${notoSansTelugu.variable} ${playfairDisplay.variable} ${manrope.variable}`}>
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
        <AppProviders>
          <AppLoadingGate>{children}</AppLoadingGate>
        </AppProviders>
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  )
}
