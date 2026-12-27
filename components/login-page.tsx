import Image from 'next/image'
import Link from 'next/link'
import { LoginAccessPanel } from '@/components/login-access-panel'
import { LegalPolicyLinks } from '@/components/legal-policy-page'
import { ScreenWatermark } from '@/components/screen-watermark'

export function LoginPage({ authBaseUrl, initialMode = 'login', adminOnly = false, authNotice = null }: { authBaseUrl?: string; initialMode?: 'login' | 'register'; adminOnly?: boolean; authNotice?: string | null }) {
  return (
    <main className="login-shell">
      <ScreenWatermark />
      <header className="login-header">
        <Link className="login-brand" href="/" aria-label="INFINITY CODERS AI home">
          <Image
            className="login-brand-mark"
            src="/agent-logo.jpg"
            alt=""
            aria-hidden="true"
            width={48}
            height={48}
          />
          <span>INFINITY CODERS <strong>AI</strong></span>
        </Link>
        <span className="login-header-label">{adminOnly ? 'ADMINISTRATION' : 'CANDIDATE PORTFOLIO STUDIO'}</span>
      </header>

      <section className="login-layout" aria-labelledby="login-title">
        <div className="login-intro">
          <p className="login-eyebrow">{adminOnly ? 'RESTRICTED ADMINISTRATION' : 'YOUR CAREER, CLEARLY TOLD'}</p>
          <h1 id="login-title">{adminOnly ? 'Administrator sign in.' : 'Build a story that moves your career forward.'}</h1>
          <p>{adminOnly ? 'Sign in with the designated administrator account to manage workspace operations.' : 'Sign in or create an account to continue to your portfolio studio.'}</p>
        </div>

        <div className="login-card">
          {authNotice && (
            <p className="login-auth-error" role="status">
              {authNotice}
            </p>
          )}
          <LoginAccessPanel authBaseUrl={authBaseUrl} initialMode={initialMode} adminOnly={adminOnly} />
        </div>
      </section>

      <footer className="login-footer">
        <span>A thoughtful space for your next opportunity.</span>
        <LegalPolicyLinks className="login-footer-policies" />
      </footer>
    </main>
  )
}
