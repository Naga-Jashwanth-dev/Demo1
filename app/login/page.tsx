import type { Metadata } from 'next'
import { LoginPage } from '@/components/login-page'

export const metadata: Metadata = {
  title: 'Sign in or register | INFINITY CODERS AI',
  description: 'Sign in or create an account for the INFINITY CODERS AI.',
}

const loginNotices: Record<string, string> = {
  'admin-account': 'That account is reserved for administrator access. Choose a different account to continue as a user.',
  google: 'Google sign-in was cancelled or could not be completed. Please try again.',
  'google-config': 'Google sign-in is not available right now. Please use email and password, or try again later.',
  'google-email': 'That Google account did not share a verified email address, so we could not sign you in.',
  'google-blocked': 'This account has been suspended. Contact support if you believe this is a mistake.',
}

export default async function Page({ searchParams }: { searchParams: Promise<{ section?: string; error?: string }> }) {
  const { section, error } = await searchParams
  return (
    <LoginPage
      authBaseUrl="/api/auth"
      initialMode={section === 'register' ? 'register' : 'login'}
      authNotice={error ? loginNotices[error] ?? null : null}
    />
  )
}
