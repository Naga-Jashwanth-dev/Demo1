'use client'

import { useEffect, useRef, useState } from 'react'
import { useSWRConfig } from 'swr'
import { applyNetworkQualityAttributes, readNetworkQuality, subscribeNetworkQuality } from '@/lib/network-quality'

type ConnectionState = 'online' | 'offline' | 'restored' | 'slow'

const restoredNoticeMs = 3200
const slowNoticeMs = 9000

export function NetworkStatusBanner() {
  const [state, setState] = useState<ConnectionState>('online')
  const restoredTimer = useRef<number | null>(null)
  const slowTimer = useRef<number | null>(null)
  const { mutate } = useSWRConfig()

  useEffect(() => {
    let isOnline = readNetworkQuality() !== 'offline'
    let wasSlow = false
    applyNetworkQualityAttributes()

    const clearRestoredTimer = () => {
      if (restoredTimer.current !== null) {
        window.clearTimeout(restoredTimer.current)
        restoredTimer.current = null
      }
    }
    const clearSlowTimer = () => {
      if (slowTimer.current !== null) {
        window.clearTimeout(slowTimer.current)
        slowTimer.current = null
      }
    }

    const showSlowNotice = () => {
      clearSlowTimer()
      setState('slow')
      slowTimer.current = window.setTimeout(() => {
        slowTimer.current = null
        setState('online')
      }, slowNoticeMs)
    }

    const handleOffline = () => {
      isOnline = false
      clearRestoredTimer()
      clearSlowTimer()
      setState('offline')
    }

    const handleOnline = () => {
      if (!isOnline) {
        isOnline = true
        clearSlowTimer()
        setState('restored')
        void mutate(() => true, undefined, { revalidate: true }).catch(() => undefined)
        clearRestoredTimer()
        restoredTimer.current = window.setTimeout(() => {
          restoredTimer.current = null
          setState('online')
        }, restoredNoticeMs)
        return
      }
      if (restoredTimer.current !== null) return
      const quality = readNetworkQuality()
      if (quality === 'slow') {
        if (wasSlow) return
        wasSlow = true
        showSlowNotice()
      } else if (wasSlow) {
        wasSlow = false
        clearSlowTimer()
        setState('online')
      }
    }

    const initialQuality = readNetworkQuality()
    applyNetworkQualityAttributes(initialQuality)
    if (initialQuality === 'offline') setState('offline')
    else if (initialQuality === 'slow') {
      wasSlow = true
      showSlowNotice()
    }

    const unsubscribe = subscribeNetworkQuality((quality) => {
      applyNetworkQualityAttributes(quality)
      if (quality === 'offline') {
        handleOffline()
        return
      }
      handleOnline()
    })

    return () => {
      unsubscribe()
      clearRestoredTimer()
      clearSlowTimer()
    }
  }, [mutate])

  if (state === 'online') return null

  return (
    <div
      className={`network-status-banner network-status-banner--${state}`}
      role="status"
      aria-live="polite"
    >
      {state === 'offline'
        ? 'You are offline. Your work stays on this screen and will reconnect automatically.'
        : state === 'slow'
          ? 'Slow connection detected. Messages still send and retry on their own — replies may take a little longer.'
          : 'Back online. Refreshing your latest data…'}
    </div>
  )
}
