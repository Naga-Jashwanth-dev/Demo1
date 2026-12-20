import { redirect } from 'next/navigation'
import { AdminOAuthAccountGuard } from '@/components/admin-oauth-account-guard'
import { canAccessAdmin } from '@/lib/auth/admin-policy'
import { getCurrentAccount } from '@/lib/auth/admin'

export const dynamic = 'force-dynamic'

export default async function AuthCallbackPage() {
  const current = await getCurrentAccount()
  if (canAccessAdmin(current.account)) return <AdminOAuthAccountGuard />
  redirect('/')
}
