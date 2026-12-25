'use client'

import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'

type LoginProviderButtonsProps = {
  authBaseUrl?: string
  termsAccepted?: boolean
  requireTerms?: boolean
  mode?: 'login' | 'register'
  describedById?: string
}

export function LoginProviderButtons({
  authBaseUrl,
  termsAccepted = false,
  requireTerms = false,
  mode = 'login',
  describedById,
}: LoginProviderButtonsProps) {
  const [isStarting, setIsStarting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const isRegistering = mode === 'register'

  useEffect(() => {
    function resetStartingState(event: PageTransitionEvent) {
      if (event.persisted) setIsStarting(false)
    }
    window.addEventListener('pageshow', resetStartingState)
    return () => window.removeEventListener('pageshow', resetStartingState)
  }, [])

  function signInWithGoogle() {
    if (requireTerms && !termsAccepted) {
      setError('Please agree to the Terms and Conditions before signing in.')
      return
    }

    if (!authBaseUrl) {
      setError('Sign-in is temporarily unavailable. Please try again later.')
      return
    }

    setError(null)
    setIsStarting(true)

    const startUrl = `${authBaseUrl.replace(/\/$/, '')}/google/start`

    // Embedded previews cannot be navigated to Google's consent screen, so open it in a tab.
    if (window.self !== window.top) {
      const popup = window.open(startUrl, '_blank')
      if (!popup) {
        setIsStarting(false)
        setError('Allow pop-ups for this site, then try again.')
        return
      }
      popup.opener = null
      setIsStarting(false)
      return
    }

    window.location.assign(startUrl)
  }

  return (
    <div className="login-providers" aria-describedby={describedById}>
      <Button
        className="login-provider"
        variant="outline"
        size="lg"
        type="button"
        onClick={signInWithGoogle}
        disabled={isStarting || !authBaseUrl || (requireTerms && !termsAccepted)}
      >
        <img src="/google-icon.svg" alt="" aria-hidden="true" />
        <span>
          {isStarting
            ? 'Connecting to Google…'
            : isRegistering
              ? 'Sign up with Google'
              : 'Sign in with Google'}
        </span>
      </Button>
      {isStarting && (
        <p className="login-provider-status" role="status">
          Redirecting to Google sign-in…
        </p>
      )}
      {error && <p className="login-provider-error" role="alert">{error}</p>}
    </div>
  )
}
