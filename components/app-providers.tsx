'use client'

import { SWRConfig } from 'swr'
import { NetworkStatusBanner } from '@/components/network-status-banner'
import { ThemeProvider } from '@/components/theme-provider'

export function AppProviders({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider>
      <SWRConfig
        value={{
          dedupingInterval: 4000,
          focusThrottleInterval: 20000,
          errorRetryCount: 2,
          errorRetryInterval: 3000,
          keepPreviousData: true,
          revalidateOnReconnect: true,
          shouldRetryOnError: true,
        }}
      >
        <NetworkStatusBanner />
        {children}
      </SWRConfig>
    </ThemeProvider>
  )
}
