'use client'

import { SWRConfig } from 'swr'
import { NetworkStatusBanner } from '@/components/network-status-banner'

export function AppProviders({ children }: { children: React.ReactNode }) {
  return (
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
  )
}
