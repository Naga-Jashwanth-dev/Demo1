'use client'

import { useState } from 'react'
import { createAppAuthClient } from '@/lib/auth/client'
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

  async function signInWithGoogle() {
    if (requireTerms && !termsAccepted) {
      setError('Please agree to the Terms and Conditions before signing in.')
      return
    }

    if (!authBaseUrl) {
      setError('Sign-in is temporarily unavailable. Please try again later.')
      return
    }

    setIsStarting(true)
    setError(null)

    try {
      const auth = createAppAuthClient(authBaseUrl)
      const result = await auth.signIn.social({
        provider: 'google',
        callbackURL: new URL('/auth/callback', window.location.origin).toString(),
        additionalParams: { prompt: 'select_account' },
      })

      if (result.error) {
        setError('We couldn’t start Google sign-in. Please try again in a moment.')
      }
    } catch {
      setError('We couldn’t start Google sign-in. Please try again in a moment.')
    } finally {
      setIsStarting(false)
    }
  }

  return (
    <div className="login-providers" aria-describedby={describedById}>
      <Button
        className="login-provider"
        variant="outline"
        size="lg"
        type="button"
        onClick={() => signInWithGoogle()}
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
