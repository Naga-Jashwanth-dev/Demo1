'use client'

import { useRef, useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { Eye, EyeOff } from 'lucide-react'
import { createAppAuthClient } from '@/lib/auth/client'
import { getPasswordResetRedirectUrl } from '@/lib/auth/password-reset-url'
import { ADMIN_EMAIL } from '@/lib/auth/admin-policy'
import { Button } from '@/components/ui/button'

type EmailPasswordAuthFormProps = {
  authBaseUrl?: string
  mode: 'login' | 'register'
  audience?: 'user' | 'admin'
  requireTermsAcceptance?: boolean
  termsAccepted?: boolean
  onOpenTerms?: () => void
  onTermsAcceptedChange?: (accepted: boolean) => void
  onForgotPasswordChange?: (isForgotPassword: boolean) => void
}

export function EmailPasswordAuthForm({
  authBaseUrl,
  mode,
  audience = 'user',
  requireTermsAcceptance = false,
  termsAccepted = false,
  onOpenTerms,
  onTermsAcceptedChange,
  onForgotPasswordChange,
}: EmailPasswordAuthFormProps) {
  const router = useRouter()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [phoneNumber, setPhoneNumber] = useState('')
  const [gender, setGender] = useState<'male' | 'female' | ''>('')
  const [password, setPassword] = useState('')
  const [isPasswordVisible, setIsPasswordVisible] = useState(false)
  const [accountCreated, setAccountCreated] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const submittingRef = useRef(false)
  const [error, setError] = useState<string | null>(null)
  const [isForgotPassword, setIsForgotPassword] = useState(false)
  const [resetEmailSent, setResetEmailSent] = useState(false)
  const isRegistering = mode === 'register'

  async function ensureRegisteredSession(auth: ReturnType<typeof createAppAuthClient>) {
    const currentSession = await auth.getSession()
    const sessionEmail = currentSession.data?.user?.email?.trim().toLowerCase()
    if (!currentSession.error && sessionEmail === email.trim().toLowerCase()) return null

    const signInResult = await auth.signIn.email({ email: email.trim(), password })
    if (signInResult.error) {
      return 'Your account was created, but we couldn’t sign in to save its profile. Your details are still here; try again after signing in.'
    }

    const verifiedSession = await auth.getSession()
    if (verifiedSession.error || verifiedSession.data?.user?.email?.trim().toLowerCase() !== email.trim().toLowerCase()) {
      return 'Your account was created, but we couldn’t confirm its session to save the profile. Please try again.'
    }

    return null
  }

  async function confirmAdminAccess() {
    try {
      const response = await fetch('/api/account/profile', {
        method: 'GET',
        credentials: 'same-origin',
        cache: 'no-store',
      })
      if (!response.ok) return false
      const payload = (await response.json().catch(() => null)) as { profile?: { isAdmin?: boolean } } | null
      return payload?.profile?.isAdmin === true
    } catch {
      return false
    }
  }

  async function saveRegisteredProfile() {
    try {
      const profileDetails = new FormData()
      profileDetails.set('phoneNumber', `+91 ${phoneNumber.trim()}`)
      profileDetails.set('gender', gender)
      const response = await fetch('/api/account/profile', {
        method: 'PUT',
        credentials: 'same-origin',
        body: profileDetails,
      })
      const payload: unknown = await response.json().catch(() => null)
      if (response.ok) return null

      const detail = payload && typeof payload === 'object' && 'error' in payload && typeof payload.error === 'string'
        ? payload.error
        : 'Please check your details and try again.'
      return `Your account was created, but its profile details were not saved. ${detail}`
    } catch {
      return 'Your account was created, but its profile details were not saved. Please try again.'
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submittingRef.current) return
    setError(null)

    if (mode === 'login' && requireTermsAcceptance && !isForgotPassword && !termsAccepted) {
      setError('Please agree to the Terms and Conditions before signing in.')
      return
    }

    if (!authBaseUrl) {
      setError('Authentication is temporarily unavailable. Please try again later.')
      return
    }

    if (isRegistering && email.trim().toLowerCase() === ADMIN_EMAIL) {
      setError('This email is reserved for the administrator account. Sign in instead.')
      return
    }

    if (!isRegistering && audience === 'admin' && email.trim().toLowerCase() !== ADMIN_EMAIL) {
      setError('Use the designated administrator email to continue.')
      return
    }

    submittingRef.current = true
    setIsSubmitting(true)

    try {
      const auth = createAppAuthClient(authBaseUrl)

      if (isRegistering && accountCreated) {
        const sessionError = await ensureRegisteredSession(auth)
        if (sessionError) {
          setError(sessionError)
          return
        }
        const profileSaveError = await saveRegisteredProfile()
        if (profileSaveError) {
          setError(profileSaveError)
          return
        }
        router.replace('/')
        router.refresh()
        return
      }

      if (isForgotPassword) {
        const result = await auth.requestPasswordReset({
          email: email.trim(),
          redirectTo: getPasswordResetRedirectUrl(),
        })
        if (result.error) {
          setError(result.error.message || 'We couldn’t send a reset link. Please try again.')
          return
        }
        setResetEmailSent(true)
        return
      }

      const result = isRegistering
        ? await auth.signUp.email({ name: name.trim(), email: email.trim(), password })
        : await auth.signIn.email({ email: email.trim(), password })

      if (result.error) {
        const message = result.error.message?.toLowerCase() ?? ''
        if (isRegistering && /already|exists|registered/.test(message)) {
          setError('An account with this email already exists. Try logging in instead.')
        } else if (/password/.test(message)) {
          setError(isRegistering ? 'Choose a stronger password and try again.' : 'Your email or password is incorrect.')
        } else {
          const detail = result.error.message?.replace(/[\r\n]+/g, ' ').trim().slice(0, 180)
          setError(
            detail ||
              (isRegistering
                ? 'We couldn’t create your account. Check your details and try again.'
                : 'We couldn’t sign you in. Check your email and password and try again.'),
          )
        }
        return
      }

      if (isRegistering) {
        setAccountCreated(true)
        const sessionError = await ensureRegisteredSession(auth)
        if (sessionError) {
          setError(sessionError)
          return
        }
        const profileSaveError = await saveRegisteredProfile()
        if (profileSaveError) {
          setError(profileSaveError)
          return
        }
      }

      const isAdminEmail = !isRegistering && email.trim().toLowerCase() === ADMIN_EMAIL
      if (audience === 'user' && isAdminEmail) {
        await auth.signOut()
        setError('Administrator accounts must sign in through the administrator sign-in page.')
        return
      }

      if (audience === 'admin') {
        const isAdmin = isAdminEmail && await confirmAdminAccess()
        if (!isAdmin) {
          await auth.signOut()
          setError('This account does not have administrator access. Use the designated administrator account.')
          return
        }
      }

      router.replace(audience === 'admin' ? '/admin' : '/')
      router.refresh()
    } catch (caughtError) {
      const detail = caughtError instanceof Error
        ? caughtError.message.replace(/[\r\n]+/g, ' ').trim().slice(0, 180)
        : ''
      setError(
        detail ||
          (isRegistering
            ? 'We couldn’t create your account. Check your details and try again.'
            : 'We couldn’t sign you in. Check your email and password and try again.'),
      )
    } finally {
      submittingRef.current = false
      setIsSubmitting(false)
    }
  }

  if (isForgotPassword && resetEmailSent) {
    return (
      <div className="login-auth-form" role="status">
        <p className="login-auth-hint">If an account exists for that email, a password reset link is on its way.</p>
        <button
          className="login-register-note"
          type="button"
          onClick={() => {
            setIsForgotPassword(false)
            onForgotPasswordChange?.(false)
            setResetEmailSent(false)
            setError(null)
          }}
        >
          Back to sign in
        </button>
      </div>
    )
  }

  return (
    <form className="login-auth-form" onSubmit={handleSubmit} aria-busy={isSubmitting}>
      {isRegistering && !isForgotPassword && (
        <div className="login-auth-field">
          <label htmlFor="register-name">Full name</label>
          <input
            id="register-name"
            className="login-auth-input"
            type="text"
            name="name"
            autoComplete="name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            required
          />
        </div>
      )}

      {isRegistering && !isForgotPassword && (
        <div className="login-auth-field">
          <label htmlFor="register-gender">Gender</label>
          <select
            id="register-gender"
            className="login-auth-input"
            name="gender"
            value={gender}
            onChange={(event) => setGender(event.target.value as 'male' | 'female' | '')}
            required
          >
            <option value="">Select gender</option>
            <option value="male">Male</option>
            <option value="female">Female</option>
          </select>
        </div>
      )}

      {isRegistering && !isForgotPassword && (
        <div className="login-auth-field">
          <label htmlFor="register-phone">Phone number</label>
          <div className="login-phone-input-wrap">
            <span className="login-phone-country-code" aria-hidden="true">+91</span>
            <input
              id="register-phone"
              className="login-auth-input"
              type="tel"
              name="tel-national"
              autoComplete="tel-national"
              inputMode="tel"
              maxLength={30}
              placeholder="98765 43210"
              value={phoneNumber}
              onChange={(event) => setPhoneNumber(event.target.value)}
              aria-describedby="register-phone-hint"
              required
            />
          </div>
          <p className="login-auth-hint" id="register-phone-hint">India country code +91 is set. Enter your number without the country code.</p>
        </div>
      )}

      <div className="login-auth-field">
        <label htmlFor={`${mode}-email`}>Email address</label>
        <input
          id={`${mode}-email`}
          className="login-auth-input login-auth-email-input"
          type={audience === 'admin' ? 'text' : 'email'}
          inputMode="email"
          name="email"
          autoComplete={audience === 'admin' ? 'username' : 'email'}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          required
        />
      </div>

      {!isForgotPassword && (
        <div className="login-auth-field">
          <label htmlFor={`${mode}-password`}>Password</label>
          <div className="login-auth-password-wrap">
            <input
              id={`${mode}-password`}
              className="login-auth-input"
              type={isPasswordVisible ? 'text' : 'password'}
              name="password"
              autoComplete={isRegistering ? 'new-password' : 'current-password'}
              minLength={isRegistering ? 8 : undefined}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              aria-describedby={isRegistering ? 'register-password-hint' : undefined}
              required
            />
            <button
              className="login-password-toggle"
              type="button"
              aria-label={isPasswordVisible ? 'Hide password' : 'Show password'}
              aria-pressed={isPasswordVisible}
              aria-controls={`${mode}-password`}
              onClick={() => setIsPasswordVisible((visible) => !visible)}
            >
              {isPasswordVisible ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
            </button>
          </div>
          {isRegistering && <p className="login-auth-hint" id="register-password-hint">Use at least 8 characters.</p>}
        </div>
      )}

      {mode === 'login' && audience !== 'admin' && !isForgotPassword && (
        <button
          className="login-register-note"
          type="button"
          onClick={() => {
            setError(null)
            setIsForgotPassword(true)
            onForgotPasswordChange?.(true)
            setResetEmailSent(false)
          }}
        >
          Forgot password?
        </button>
      )}

      {requireTermsAcceptance && !isForgotPassword && (
        <div className="login-terms-consent">
          <input
            id="login-terms-accepted"
            type="checkbox"
            checked={termsAccepted}
            onChange={(event) => {
              const accepted = event.target.checked
              setError(null)
              onTermsAcceptedChange?.(accepted)
            }}
            aria-label="I agree to the Terms and Conditions"
            required
          />
          <label htmlFor="login-terms-accepted">I agree to the</label>
          <button type="button" aria-haspopup="dialog" onClick={onOpenTerms}>
            Terms and Conditions
          </button>
        </div>
      )}

      <Button
        className="login-auth-submit"
        type="submit"
        size="lg"
        disabled={isSubmitting || !authBaseUrl || (mode === 'login' && requireTermsAcceptance && !isForgotPassword && !termsAccepted)}
      >
        {isSubmitting
          ? isForgotPassword ? 'Sending reset link…' : isRegistering ? accountCreated ? 'Saving profile…' : 'Creating account…' : 'Signing in…'
          : isForgotPassword
            ? 'Send reset link'
            : isRegistering ? accountCreated ? 'Save profile details' : 'Create account' : 'Log in'}
      </Button>

      {isForgotPassword && (
        <button className="login-register-note" type="button" onClick={() => {
          setError(null)
          setIsForgotPassword(false)
          onForgotPasswordChange?.(false)
          setResetEmailSent(false)
        }}>
          Back to sign in
        </button>
      )}

      {error && <p className="login-auth-error" role="alert">{error}</p>}
    </form>
  )
}
