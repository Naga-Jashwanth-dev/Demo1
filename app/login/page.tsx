import type { Metadata } from 'next'
import { LoginPage } from '@/components/login-page'

export const metadata: Metadata = {
  title: 'Sign in or register | INFINITY CODERS AI',
  description: 'Sign in or create an account for the INFINITY CODERS AI.',
}

export default async function Page({ searchParams }: { searchParams: Promise<{ section?: string; error?: string }> }) {
  const { section, error } = await searchParams
  return (
    <LoginPage
      authBaseUrl="/api/auth"
      initialMode={section === 'register' ? 'register' : 'login'}
      adminAccountRejected={error === 'admin-account'}
      oauthFailed={error === 'google'}
    />
  )
}
