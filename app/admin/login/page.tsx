import type { Metadata } from 'next'
import { LoginPage } from '@/components/login-page'

export const metadata: Metadata = {
  title: 'Administrator sign in | INFINITY CODERS AI',
  description: 'Restricted sign-in for the INFINITY CODERS AI administrator.',
  robots: { index: false, follow: false },
}

export default function AdminLoginPage() {
  return <LoginPage authBaseUrl="/api/auth" adminOnly />
}
