import { and, eq } from 'drizzle-orm'
import { NextResponse } from 'next/server'
import { z } from 'zod'
import { getAuth } from '@/lib/auth/server'
import { db } from '@/lib/db'
import { appBuilderHistory } from '@/lib/db/schema'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

type RouteContext = { params: Promise<{ appId: string }> }

export async function GET(_request: Request, { params }: RouteContext) {
  const sessionResult = await getAuth().getSession()
  const userId = sessionResult.data?.user?.id
  if (sessionResult.error || !userId) {
    return NextResponse.json({ error: 'Sign in to view your app history.' }, { status: 401 })
  }

  const { appId } = await params
  if (!z.string().uuid().safeParse(appId).success) {
    return NextResponse.json({ error: 'App not found.' }, { status: 404 })
  }

  try {
    const [app] = await db.select({
      id: appBuilderHistory.id,
      title: appBuilderHistory.title,
      prompt: appBuilderHistory.prompt,
      deploymentUrl: appBuilderHistory.deploymentUrl,
      status: appBuilderHistory.status,
      createdAt: appBuilderHistory.createdAt,
    }).from(appBuilderHistory)
      .where(and(eq(appBuilderHistory.id, appId), eq(appBuilderHistory.userId, userId)))
      .limit(1)

    if (!app) return NextResponse.json({ error: 'App not found.' }, { status: 404 })
    return NextResponse.json({ app })
  } catch (error) {
    console.error('App history item could not be loaded:', error)
    return NextResponse.json({ error: 'Your app could not be loaded.' }, { status: 500 })
  }
}
