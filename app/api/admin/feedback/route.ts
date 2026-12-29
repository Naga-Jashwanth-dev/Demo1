import { NextResponse } from 'next/server'
import { getCurrentAccount } from '@/lib/auth/admin'
import { canAccessAdmin } from '@/lib/auth/admin-policy'
import { pool } from '@/lib/db'

export const dynamic = 'force-dynamic'

type FeedbackRow = {
  id: string
  name: string | null
  email: string | null
  category: string
  rating: number | null
  message: string
  page: string | null
  delivery_status: string
  created_at: string
  account_email: string | null
}

export async function GET() {
  const { authenticated, account } = await getCurrentAccount()
  if (!authenticated) return NextResponse.json({ error: 'Sign in to continue.' }, { status: 401 })
  if (!canAccessAdmin(account)) return NextResponse.json({ error: 'Administrator access required.' }, { status: 403 })

  try {
    const result = await pool.query<FeedbackRow>(
      `SELECT f.id, f.name, f.email, f.category, f.rating, f.message, f.page, f.delivery_status, f.created_at,
              u.email AS account_email
       FROM public.feedback f
       LEFT JOIN neon_auth."user" u ON u.id = f.user_id
       ORDER BY f.created_at DESC
       LIMIT 200`,
    )

    const feedback = result.rows.map((row) => ({
      id: row.id,
      name: row.name,
      email: row.email,
      accountEmail: row.account_email,
      category: row.category,
      rating: row.rating,
      message: row.message,
      page: row.page,
      deliveryStatus: row.delivery_status,
      createdAt: row.created_at,
    }))

    return NextResponse.json({ feedback })
  } catch (error) {
    const code = (error as { code?: string } | null)?.code
    if (code === '42P01') return NextResponse.json({ feedback: [] })
    console.error('Administrator feedback inbox could not be loaded:', error)
    return NextResponse.json({ error: 'Feedback could not be loaded. Please try again.' }, { status: 500 })
  }
}
