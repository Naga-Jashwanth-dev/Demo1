'use client'

import { useState } from 'react'
import Link from 'next/link'
import { EmailPasswordAuthForm } from '@/components/email-password-auth-form'
import { LoginProviderButtons } from '@/components/login-provider-buttons'
import { TermsAndConditionsDialog } from '@/components/terms-and-conditions-dialog'

type LoginAccessPanelProps = {
  authBaseUrl?: string
  initialMode?: AccessMode
  adminOnly?: boolean
}

type AccessMode = 'login' | 'register'

export function LoginAccessPanel({ authBaseUrl, initialMode = 'login', adminOnly = false }: LoginAccessPanelProps) {
  const [mode, setMode] = useState<AccessMode>(adminOnly ? 'login' : initialMode)
  const [isForgotPassword, setIsForgotPassword] = useState(false)
  const [termsAccepted, setTermsAccepted] = useState(false)
  const [isTermsDialogOpen, setIsTermsDialogOpen] = useState(false)
  const isRegistering = !adminOnly && mode === 'register'

  function selectMode(nextMode: AccessMode) {
    setMode(nextMode)
    setIsForgotPassword(false)
    setTermsAccepted(false)
    setIsTermsDialogOpen(false)
  }

  return (
    <>
      {!adminOnly && (
        <div className="login-mode-switch" role="group" aria-label="Account access">
          <button type="button" aria-pressed={isRegistering} onClick={() => selectMode('register')}>
            Register
          </button>
          <button type="button" aria-pressed={mode === 'login'} onClick={() => selectMode('login')}>
            Log in
          </button>
        </div>
      )}

      <div className="login-card-heading">
          <span className="login-card-kicker">{adminOnly ? 'ADMINISTRATOR ACCESS' : 'INFINITY CODERS AI'}</span>
          <h2>{isForgotPassword ? 'Forgot your password?' : isRegistering ? 'Create your account' : adminOnly ? 'Admin sign in' : 'Sign in'}</h2>
          <p>
            {isForgotPassword
              ? 'We’ll email you a secure link to choose a new password.'
              : adminOnly
                ? 'This sign-in is reserved for the designated administrator account.'
                : isRegistering
                  ? 'Start building your portfolio studio.'
                  : "Choose how you'd like to continue."}
          </p>
      </div>

      <EmailPasswordAuthForm
        key={mode}
        authBaseUrl={authBaseUrl}
        mode={isRegistering ? 'register' : 'login'}
        audience={adminOnly ? 'admin' : 'user'}
        requireTermsAcceptance={!adminOnly && mode === 'login' && !isForgotPassword}
        termsAccepted={termsAccepted}
        onTermsAcceptedChange={setTermsAccepted}
        onOpenTerms={() => setIsTermsDialogOpen(true)}
        onForgotPasswordChange={setIsForgotPassword}
      />

      {!isForgotPassword && !adminOnly && (
        <>
          <div className="login-auth-divider" aria-hidden="true">
            <span>{isRegistering ? 'or sign up with' : 'or continue with'}</span>
          </div>
          <LoginProviderButtons
            authBaseUrl={authBaseUrl}
            mode={isRegistering ? 'register' : 'login'}
            requireTerms={!isRegistering}
            termsAccepted={termsAccepted}
            describedById="login-provider-note"
          />
          <div className="login-provider-note" id="login-provider-note" role="note">
            <span className="login-note-dot" aria-hidden="true" />
            <span>
              {isRegistering
                ? 'Google creates your account automatically and signs you in securely.'
                : 'Continue with Google to sign in, or create an account in one step.'}
            </span>
          </div>
        </>
      )}

      {isRegistering && (
        <p className="login-register-note">
          Already have an account?{' '}
          <button type="button" onClick={() => selectMode('login')}>Log in</button>
        </p>
      )}

      <Link className="login-back-link" href={adminOnly ? '/login' : '/admin/login'}>
        {adminOnly ? 'Back to member sign in' : 'Administrator sign in'}
      </Link>
      <TermsAndConditionsDialog open={isTermsDialogOpen} onClose={() => setIsTermsDialogOpen(false)} />
    </>
  )
}
