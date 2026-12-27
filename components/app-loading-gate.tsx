'use client'

import Image from 'next/image'
import { usePathname } from 'next/navigation'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'

const initialLoadingDuration = 3_000
const routeLoadingDuration = 180

const loadingMessages = [
  'Initializing AI Agent...',
  'Preparing Intelligence...',
  'Connecting AI Systems...',
  'Almost Ready...',
]

const bypassLoadingPaths = [
  '/terms-and-conditions',
  '/privacy-policy',
  '/refund-policy',
  '/cancellation-policy',
  '/login',
  '/auth/callback',
  '/reset-password',
]

// Draft portfolio previews render inside an embedded frame, so the intro loader would only delay them.
const bypassLoadingPrefixes = ['/portfolio-preview/']

export function AppLoadingGate({ children }: { children: ReactNode }) {
  const pathname = usePathname()
  const shouldBypassLoading = bypassLoadingPaths.includes(pathname)
    || bypassLoadingPrefixes.some((prefix) => pathname.startsWith(prefix))
  const [isReady, setIsReady] = useState(false)
  const [messageIndex, setMessageIndex] = useState(0)
  const [hasLoadIssue, setHasLoadIssue] = useState(false)
  const hasCompletedInitialLoad = useRef(false)
  const previousPathname = useRef(pathname)
  const routeTimer = useRef<number | null>(null)

  const showRouteLoading = useCallback(() => {
    setIsReady(false)
    setHasLoadIssue(false)
    setMessageIndex(0)
    if (routeTimer.current !== null) window.clearTimeout(routeTimer.current)
    routeTimer.current = window.setTimeout(() => {
      routeTimer.current = null
      setIsReady(true)
    }, routeLoadingDuration)
  }, [])

  useEffect(() => {
    let isFinished = false
    let revealFrame = 0
    let secondRevealFrame = 0

    const finishLoading = () => {
      if (isFinished) return
      isFinished = true
      hasCompletedInitialLoad.current = true
      window.clearTimeout(minimumDurationTimer)
      window.clearTimeout(fallbackTimer)
      window.clearInterval(messageTimer)
      window.removeEventListener('error', handleResourceError, true)
      revealFrame = window.requestAnimationFrame(() => {
        secondRevealFrame = window.requestAnimationFrame(() => setIsReady(true))
      })
    }

    const handleResourceError = () => setHasLoadIssue(true)
    const minimumDurationTimer = window.setTimeout(finishLoading, initialLoadingDuration)
    const fallbackTimer = window.setTimeout(finishLoading, 6_000)
    const messageTimer = window.setInterval(() => {
      setMessageIndex((currentIndex) => (currentIndex + 1) % loadingMessages.length)
    }, 1_000)

    window.addEventListener('error', handleResourceError, true)

    return () => {
      isFinished = true
      window.clearTimeout(minimumDurationTimer)
      window.clearTimeout(fallbackTimer)
      window.clearInterval(messageTimer)
      window.removeEventListener('error', handleResourceError, true)
      window.cancelAnimationFrame(revealFrame)
      window.cancelAnimationFrame(secondRevealFrame)
    }
  }, [])

  useEffect(() => {
    if (previousPathname.current === pathname) return
    previousPathname.current = pathname
    if (!hasCompletedInitialLoad.current || routeTimer.current !== null) return
    showRouteLoading()
  }, [pathname, showRouteLoading])

  useEffect(() => {
    const handleInternalNavigation = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
      if (!(event.target instanceof Element)) return

      const link = event.target.closest<HTMLAnchorElement>('a[href]')
      if (!link || link.hasAttribute('download') || (link.target && link.target !== '_self')) return

      const destination = new URL(link.href, window.location.href)
      if (destination.origin !== window.location.origin) return
      if (destination.pathname === window.location.pathname && destination.search === window.location.search) return

      showRouteLoading()
    }

    document.addEventListener('click', handleInternalNavigation, true)
    return () => {
      document.removeEventListener('click', handleInternalNavigation, true)
      if (routeTimer.current !== null) window.clearTimeout(routeTimer.current)
    }
  }, [showRouteLoading])

  return (
    <>
      <div className={`app-loading-content${isReady || shouldBypassLoading ? ' app-loading-content--ready' : ''}`}>
        {children}
      </div>
      <div
        className={`app-loading-screen${isReady || shouldBypassLoading ? ' app-loading-screen--dismissed' : ''}`}
      >
        <div className="app-loading-stars" aria-hidden="true">
          {Array.from({ length: 14 }, (_, index) => <span key={index} />)}
        </div>
        <div className="app-loading-card">
          <div className="app-loading-logo-shell">
            <span className="app-loading-sweep" aria-hidden="true" />
            <span className="app-loading-orbit app-loading-orbit-a" aria-hidden="true" />
            <span className="app-loading-orbit app-loading-orbit-b" aria-hidden="true" />
            <Image
              className="app-loading-logo"
              src="/agent-logo.jpg"
              alt=""
              aria-hidden="true"
              width={240}
              height={240}
              priority
            />
          </div>
          <p className="app-loading-team">INFINITY CODERS</p>
          <h1 className="app-loading-title">INFINITY CODERS AI</h1>
          <p className="app-loading-message" role="status" aria-live="polite" aria-atomic="true">
            <span className="app-loading-message-text" key={hasLoadIssue ? 'issue' : messageIndex}>
              {hasLoadIssue ? 'Opening your workspace...' : loadingMessages[messageIndex]}
            </span>
          </p>
          <div className="app-loading-indicator" aria-hidden="true">
            <span />
            <span />
            <span />
          </div>
        </div>
      </div>
    </>
  )
}
