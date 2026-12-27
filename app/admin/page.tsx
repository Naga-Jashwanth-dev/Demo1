import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { getCurrentAccount } from '@/lib/auth/admin'
import { canAccessAdmin } from '@/lib/auth/admin-policy'
import { AdminDashboard } from '@/components/admin-dashboard'
import { ScreenWatermark } from '@/components/screen-watermark'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Admin dashboard | INFINITY CODERS AI',
  description: 'Manage accounts, portfolios, AI conversations, resumes, membership plans, templates, and encrypted backups for INFINITY CODERS AI.',
  robots: { index: false, follow: false },
}

export default async function AdminPage() {
  const { authenticated, account } = await getCurrentAccount()
  if (!authenticated) redirect('/admin/login')

  if (!canAccessAdmin(account)) {
    return (
      <main className="admin-shell">
        <ScreenWatermark />
        <section className="admin-access-denied" aria-labelledby="admin-denied-title">
          <span className="admin-kicker">RESTRICTED AREA</span>
          <h1 id="admin-denied-title">Administrator access required</h1>
          <p>This dashboard is limited to the INFINITY CODERS AI administrator account.</p>
          <a href="/">Return to your workspace</a>
        </section>
      </main>
    )
  }

  return <AdminDashboard adminName="INFINITY CODERS" adminEmail={account.email} adminUserId={account.id} />
}
