import { redirect } from 'next/navigation'
import { canAccessAdmin } from '@/lib/auth/admin-policy'
import { getCurrentAccount } from '@/lib/auth/admin'

export default async function AuthCallbackPage() {
  const current = await getCurrentAccount()
  if (canAccessAdmin(current.account)) redirect('/login?notice=admin-section')
  redirect('/')
}
