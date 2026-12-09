import type { Metadata } from 'next'
import { LoginPage } from '@/components/login-page'

export const metadata: Metadata = {
  title: 'Create an account | INFINITY CODERS AI',
  description: 'Create an account for the INFINITY CODERS AI candidate portfolio studio.',
}

export default function Page() {
  return <LoginPage initialMode="register" />
}
