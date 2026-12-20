'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createAppAuthClient } from '@/lib/auth/client'
import { Button } from '@/components/ui/button'

export function AdminOAuthAccountGuard() {
  const router = useRouter()
  const hasStartedRef = useRef(false)
  const [error, setError] = useState(false)
  const [isSigningOut, setIsSigningOut] = useState(true)

  async function signOutAdminAccount() {
    setIsSigningOut(true)
    setError(false)

    try {
      const result = await createAppAuthClient('/api/auth').signOut()
      if (result.error) throw new Error('Sign-out failed')
      router.replace('/login?error=admin-account')
      router.refresh()
    } catch {
      setError(true)
      setIsSigningOut(false)
      hasStartedRef.current = false
    }
  }

  useEffect(() => {
    if (hasStartedRef.current) return
    hasStartedRef.current = true
    void signOutAdminAccount()
  }, [])

  return (
    <main className="login-shell" aria-busy={isSigningOut}>
      <section className="login-layout" aria-labelledby="oauth-guard-title">
        <div className="login-card">
          <div className="login-card-heading">
            <span className="login-card-kicker">ACCOUNT SELECTION</span>
            <h1 id="oauth-guard-title">Use a user account</h1>
            <p>
              {error
                ? 'We could not safely close the administrator session. Check your connection and try again.'
                : 'The selected account is reserved for administration. Closing that session before returning you to user sign-in.'}
            </p>
          </div>
          {error && (
            <Button className="login-auth-submit" size="lg" onClick={() => void signOutAdminAccount()}>
              Try again
            </Button>
          )}
          {isSigningOut && <p className="login-provider-status" role="status">Signing out…</p>}
        </div>
      </section>
    </main>
  )
}
