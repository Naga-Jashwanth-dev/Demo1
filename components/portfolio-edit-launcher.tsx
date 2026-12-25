'use client'

import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react'
import { createPortal } from 'react-dom'
import { useRouter } from 'next/navigation'
import { Eye, EyeOff, Pencil, X } from 'lucide-react'
import type { EditablePortfolio } from '@/lib/portfolio-edit'
import { PortfolioEditForm } from '@/components/portfolio-edit-form'

type PortfolioEditLauncherProps = { portfolioId: string }

export function PortfolioEditLauncher({ portfolioId }: PortfolioEditLauncherProps) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [stage, setStage] = useState<'login' | 'edit'>('login')
  const [portfolio, setPortfolio] = useState<EditablePortfolio | null>(null)
  const [editorKey, setEditorKey] = useState(0)
  const [savedNotice, setSavedNotice] = useState('')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [loginMessage, setLoginMessage] = useState('')
  const [verifying, setVerifying] = useState(false)
  const [dialogTheme, setDialogTheme] = useState<CSSProperties>({})
  const dialogRef = useRef<HTMLDivElement>(null)
  const usernameRef = useRef<HTMLInputElement>(null)
  const launcherRef = useRef<HTMLButtonElement>(null)

  function openDialog() {
    // The dialog renders in a portal so sticky headers with backdrop-filter cannot
    // trap the fixed overlay. Carry the template's theme tokens across to it.
    const source = launcherRef.current
    if (source) {
      const computed = window.getComputedStyle(source)
      const theme: Record<string, string> = {}
      const accent = computed.getPropertyValue('--portfolio-accent').trim() || computed.getPropertyValue('--go-accent').trim()
      if (accent) theme['--portfolio-accent'] = accent
      for (const token of ['--portfolio-ink', '--portfolio-muted', '--portfolio-line', '--portfolio-accent-ink'] as const) {
        const value = computed.getPropertyValue(token).trim()
        if (value) theme[token] = value
      }
      if (computed.fontFamily) theme.fontFamily = computed.fontFamily
      setDialogTheme(theme as CSSProperties)
    }
    setStage('login')
    setPortfolio(null)
    setEditorKey(0)
    setSavedNotice('')
    setUsername('')
    setPassword('')
    setShowPassword(false)
    setError('')
    setLoginMessage('')
    setVerifying(false)
    setOpen(true)
  }

  function closeDialog() {
    if (verifying) return
    setOpen(false)
  }

  useEffect(() => {
    if (!open) return
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && !verifying) {
        setOpen(false)
        return
      }
      if (event.key !== 'Tab') return
      const dialog = dialogRef.current
      if (!dialog) return
      const focusable = Array.from(dialog.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
      )).filter((element) => element.offsetParent !== null)
      if (focusable.length === 0) return
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [open, verifying])

  useEffect(() => {
    if (!open) return
    if (stage === 'login') usernameRef.current?.focus()
    else dialogRef.current?.focus()
  }, [open, stage])

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (verifying) return
    setError('')
    setLoginMessage('')
    if (!username.trim() || !password) {
      setError('Enter your username and password.')
      return
    }

    setVerifying(true)
    try {
      const response = await fetch(`/api/portfolios/${portfolioId}/edit-session`, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: username.trim(), password }),
      })
      const payload = await response.json().catch(() => null) as { portfolio?: EditablePortfolio; error?: string } | null
      if (!response.ok || !payload?.portfolio) {
        setError(payload?.error || 'Unable to verify those login details. Please try again.')
        return
      }
      setPortfolio(payload.portfolio)
      setPassword('')
      setSavedNotice('')
      setEditorKey((current) => current + 1)
      setStage('edit')
    } catch {
      setError('Unable to reach the server. Check your connection and try again.')
    } finally {
      setVerifying(false)
    }
  }

  function handleSessionExpired(message: string) {
    setPortfolio(null)
    setStage('login')
    setPassword('')
    setError('')
    setSavedNotice('')
    setLoginMessage(message)
  }

  function handleSaved(updated: EditablePortfolio) {
    setPortfolio(updated)
    setSavedNotice('Profile saved. Your public portfolio now shows these changes.')
    setEditorKey((current) => current + 1)
    router.refresh()
  }

  return (
    <>
      <button ref={launcherRef} className="portfolio-edit-launcher" type="button" onClick={openDialog} aria-haspopup="dialog">
        <Pencil size={12} aria-hidden="true" /> Edit profile
      </button>

      {open && typeof document !== 'undefined' && createPortal(
        <div className="portfolio-edit-overlay" style={dialogTheme} onMouseDown={(event) => { if (event.target === event.currentTarget) closeDialog() }}>
          <div
            className="portfolio-edit-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="portfolio-edit-dialog-title"
            ref={dialogRef}
            tabIndex={-1}
          >
            <div className="portfolio-edit-head">
              <div>
                <p>CANDIDATE-OWNED PROFILE</p>
                <h2 id="portfolio-edit-dialog-title">{stage === 'login' ? 'Verify your account' : 'Edit profile'}</h2>
              </div>
              <button type="button" className="portfolio-edit-close" onClick={closeDialog} disabled={verifying} aria-label="Close edit profile dialog">
                <X size={16} aria-hidden="true" />
              </button>
            </div>

            {stage === 'login' || !portfolio ? (
              <form className="portfolio-edit-login" onSubmit={handleLogin} noValidate>
                <div className="portfolio-edit-body">
                  <p className="portfolio-edit-intro">
                    Enter the username and password of the account that created this portfolio. Only that account can edit this profile.
                  </p>
                  {loginMessage && <p className="portfolio-edit-notice" role="status">{loginMessage}</p>}
                  {error && <p className="portfolio-edit-error" role="alert">{error}</p>}

                  <div className="portfolio-edit-login-fields">
                    <div className="portfolio-edit-field">
                      <label htmlFor="portfolio-edit-username">Username (account email)</label>
                      <input
                        id="portfolio-edit-username"
                        ref={usernameRef}
                        className="portfolio-edit-input"
                        type="text"
                        name="username"
                        autoComplete="username"
                        inputMode="email"
                        placeholder="you@example.com"
                        value={username}
                        onChange={(event) => setUsername(event.target.value)}
                        disabled={verifying}
                      />
                    </div>
                    <div className="portfolio-edit-field">
                      <label htmlFor="portfolio-edit-password">Password</label>
                      <div className="portfolio-edit-password-row">
                        <input
                          id="portfolio-edit-password"
                          className="portfolio-edit-input"
                          type={showPassword ? 'text' : 'password'}
                          name="password"
                          autoComplete="current-password"
                          value={password}
                          onChange={(event) => setPassword(event.target.value)}
                          disabled={verifying}
                        />
                        <button
                          type="button"
                          className="portfolio-edit-password-toggle"
                          onClick={() => setShowPassword((current) => !current)}
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                          aria-pressed={showPassword}
                          disabled={verifying}
                        >
                          {showPassword ? <EyeOff size={15} aria-hidden="true" /> : <Eye size={15} aria-hidden="true" />}
                        </button>
                      </div>
                    </div>
                    <p className="portfolio-edit-hint">
                      Forgot your password? <a href="/reset-password" target="_blank" rel="noreferrer">Reset it here</a>, then come back to edit this portfolio.
                    </p>
                  </div>
                </div>

                <div className="portfolio-edit-foot">
                  <p className="portfolio-edit-foot-note">Your portfolio stays public while you edit.</p>
                  <div className="portfolio-edit-actions">
                    <button type="button" className="portfolio-edit-secondary" onClick={closeDialog} disabled={verifying}>Cancel</button>
                    <button type="submit" className="portfolio-edit-primary" disabled={verifying}>{verifying ? 'Verifying…' : 'Continue to edit'}</button>
                  </div>
                </div>
              </form>
            ) : (
              <PortfolioEditForm
                key={editorKey}
                portfolio={portfolio}
                savedNotice={savedNotice}
                onSaved={handleSaved}
                onClose={closeDialog}
                onSessionExpired={handleSessionExpired}
              />
            )}
          </div>
        </div>,
        document.body,
      )}
    </>
  )
}
