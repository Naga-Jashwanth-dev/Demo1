import { eq } from 'drizzle-orm'
import { NextResponse } from 'next/server'
import { z } from 'zod'
import { getCurrentAccount } from '@/lib/auth/admin'
import { canAccessAdmin } from '@/lib/auth/admin-policy'
import { db } from '@/lib/db'
import { generatedApps } from '@/lib/db/schema'
import { isSameOriginRequest } from '@/lib/membership-billing'
import { v0 } from 'v0'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

type RouteContext = { params: Promise<{ id: string }> }
const idSchema = z.string().uuid()

export async function DELETE(request: Request, { params }: RouteContext) {
  const current = await getCurrentAccount()
  if (!current.authenticated) return NextResponse.json({ error: 'Sign in to continue.' }, { status: 401 })
  if (!canAccessAdmin(current.account)) return NextResponse.json({ error: 'Administrator access required.' }, { status: 403 })
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: 'Request origin is not allowed.' }, { status: 403 })

  const { id } = await params
  if (!idSchema.safeParse(id).success) return NextResponse.json({ error: 'Generated app not found.' }, { status: 404 })

  const [app] = await db.select().from(generatedApps).where(eq(generatedApps.id, id)).limit(1)
  if (!app) return NextResponse.json({ error: 'Generated app not found.' }, { status: 404 })

  try {
    if (app.deploymentId) {
      const token = process.env.VERCEL_PERSONAL_ACCESS_TOKEN?.trim() || process.env.VERCEL_TOKEN?.trim()
      if (!token) return NextResponse.json({ error: 'Vercel deployment management is not configured, so the app record was kept.' }, { status: 503 })
      const response = await fetch(`https://api.vercel.com/v13/deployments/${encodeURIComponent(app.deploymentId)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store',
        signal: AbortSignal.timeout(10000),
      })
      if (!response.ok && response.status !== 404) {
        return NextResponse.json({ error: 'The deployment could not be removed, so the app record was kept.' }, { status: 502 })
      }
    }
    const chatResult = await v0.chats.delete({ chatId: app.v0ChatId })
    if (chatResult.error) return NextResponse.json({ error: 'The v0 project could not be removed, so the app record was kept.' }, { status: 502 })

    const [deleted] = await db.delete(generatedApps).where(eq(generatedApps.id, app.id)).returning({ id: generatedApps.id })
    if (!deleted) return NextResponse.json({ error: 'Generated app not found.' }, { status: 404 })
    return NextResponse.json({ deleted: true })
  } catch (error) {
    console.error('Admin generated app could not be deleted:', error)
    return NextResponse.json({ error: 'The app could not be completely removed, so its record was kept.' }, { status: 502 })
  }
}
