import { Analytics } from '@vercel/analytics/next'
import type { Metadata, Viewport } from 'next'
import { cookies } from 'next/headers'
import { Manrope, Noto_Sans_Telugu, Playfair_Display } from 'next/font/google'
import { AppLoadingGate } from '@/components/app-loading-gate'
import { AppProviders } from '@/components/app-providers'
import { productionPortfolioOrigin } from '@/lib/portfolio-origin'
import { DEFAULT_THEME, THEME_COLORS, THEME_COOKIE } from '@/lib/theme'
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
    icon: [{ url: '/infinity-coders-tab-logo.png', type: 'image/png', sizes: '256x256' }],
    shortcut: '/infinity-coders-tab-logo.png',
    apple: '/infinity-coders-tab-logo.png',
  },
}

export const viewport: Viewport = {
  colorScheme: 'dark light',
  themeColor: THEME_COLORS.dark,
  viewportFit: 'cover',
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  const storedTheme = (await cookies()).get(THEME_COOKIE)?.value
  const theme = storedTheme === 'light' ? 'light' : DEFAULT_THEME

  return (
    <html lang="en" className={`${theme} bg-background`}>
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
