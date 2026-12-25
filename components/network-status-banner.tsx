'use client'

import { useEffect, useRef, useState } from 'react'
import { useSWRConfig } from 'swr'

type ConnectionState = 'online' | 'offline' | 'restored'

export function NetworkStatusBanner() {
  const [state, setState] = useState<ConnectionState>('online')
  const restoredTimer = useRef<number | null>(null)
  const { mutate } = useSWRConfig()

  useEffect(() => {
    let isOnline = typeof navigator === 'undefined' || navigator.onLine !== false
    if (!isOnline) setState('offline')

    const clearRestoredTimer = () => {
      if (restoredTimer.current !== null) {
        window.clearTimeout(restoredTimer.current)
        restoredTimer.current = null
      }
    }

    const handleOnline = () => {
      if (isOnline) return
      isOnline = true
      setState('restored')
      void mutate(() => true, undefined, { revalidate: true }).catch(() => undefined)
      clearRestoredTimer()
      restoredTimer.current = window.setTimeout(() => {
        restoredTimer.current = null
        setState('online')
      }, 3200)
    }

    const handleOffline = () => {
      isOnline = false
      clearRestoredTimer()
      setState('offline')
    }

    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)
    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
      clearRestoredTimer()
    }
  }, [mutate])

  if (state === 'online') return null

  return (
    <div
      className={`network-status-banner${state === 'offline' ? ' network-status-banner--offline' : ' network-status-banner--restored'}`}
      role="status"
      aria-live="polite"
    >
      {state === 'offline'
        ? 'You are offline. Your work stays on this screen and will reconnect automatically.'
        : 'Back online. Refreshing your latest data…'}
    </div>
  )
}
