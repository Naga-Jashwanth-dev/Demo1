'use client'

import { useState } from 'react'
import Link from 'next/link'
import { SignIn, SignUp } from '@clerk/nextjs'
import { ADMIN_EMAIL } from '@/lib/auth/admin-policy'
import { TermsAndConditionsDialog } from '@/components/terms-and-conditions-dialog'

type AccessMode = 'login' | 'admin' | 'register'

export function LoginAccessPanel({ initialMode = 'login' }: { initialMode?: AccessMode }) {
  const [mode, setMode] = useState<AccessMode>(initialMode)
  const [termsAccepted, setTermsAccepted] = useState(false)
  const [isTermsDialogOpen, setIsTermsDialogOpen] = useState(false)
  const isRegistering = mode === 'register'
  const isAdminLogin = mode === 'admin'

  return (
    <>
      <div className="login-mode-switch" role="group" aria-label="Account access">
        <button type="button" aria-pressed={mode === 'login'} onClick={() => setMode('login')}>Log in</button>
        <button type="button" aria-pressed={isAdminLogin} onClick={() => setMode('admin')}>Admin</button>
        <button type="button" aria-pressed={isRegistering} onClick={() => setMode('register')}>Register</button>
      </div>

      <div className="login-card-heading">
        <span className="login-card-kicker">INFINITY CODERS AI</span>
        <h2>{isRegistering ? 'Create your account' : isAdminLogin ? 'Administrator sign in' : 'Sign in'}</h2>
        <p>{isRegistering ? 'Start building your portfolio studio.' : isAdminLogin ? 'Administrator access is restricted to the designated account.' : "Choose how you'd like to continue."}</p>
      </div>

      <div className="login-clerk-auth">
        {isRegistering ? (
          <SignUp routing="hash" signInUrl="/login" forceRedirectUrl="/" />
        ) : (
          <>
            {!isAdminLogin && (
              <div className="login-terms-consent">
                <input
                  id="login-terms-accepted"
                  type="checkbox"
                  checked={termsAccepted}
                  onChange={(event) => setTermsAccepted(event.target.checked)}
                  aria-label="I agree to the Terms and Conditions"
                />
                <label htmlFor="login-terms-accepted">I agree to the</label>
                <button type="button" aria-haspopup="dialog" onClick={() => setIsTermsDialogOpen(true)}>Terms and Conditions</button>
              </div>
            )}
            {isAdminLogin || termsAccepted ? (
              <SignIn
                routing="hash"
                signUpUrl="/register"
                forceRedirectUrl="/"
                initialValues={isAdminLogin ? { emailAddress: ADMIN_EMAIL } : undefined}
              />
            ) : (
              <p className="login-auth-hint">Agree to the Terms and Conditions to continue.</p>
            )}
          </>
        )}
      </div>

      <p className="login-register-note">
        {isRegistering ? 'Already have an account? ' : 'Need an account? '}
        <Link href={isRegistering ? '/login' : '/register'}>{isRegistering ? 'Log in' : 'Register'}</Link>
      </p>
      <Link className="login-back-link" href="/">Back to portfolio builder</Link>
      <TermsAndConditionsDialog open={isTermsDialogOpen} onClose={() => setIsTermsDialogOpen(false)} />
    </>
  )
}
