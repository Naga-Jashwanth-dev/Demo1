import { and, eq } from 'drizzle-orm'
import { NextResponse } from 'next/server'
import { z } from 'zod'
import { v0 } from 'v0'
import { getCurrentAccount } from '@/lib/auth/admin'
import { db } from '@/lib/db'
import { generatedApps } from '@/lib/db/schema'
import { getAppGenerationBlocker } from '@/lib/app-builder-generation'
import { getGeneratedAppShareUrl } from '@/lib/portfolio-origin'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(_request: Request, { params }: { params: Promise<{ appId: string }> }) {
  const current = await getCurrentAccount()
  if (!current.authenticated || !current.account?.id) {
    return NextResponse.json({ error: 'Sign in to view this app.' }, { status: 401 })
  }

  const { appId } = await params
  if (!z.string().uuid().safeParse(appId).success) {
    return NextResponse.json({ error: 'Generated app not found.' }, { status: 404 })
  }

  try {
    let [app] = await db.select().from(generatedApps)
      .where(and(eq(generatedApps.id, appId), eq(generatedApps.userId, current.account.id)))
      .limit(1)
    if (!app) return NextResponse.json({ error: 'Generated app not found.' }, { status: 404 })

    if (app.status === 'generating' && app.v0MessageId) {
      try {
        const result = await v0.messages.get({ chatId: app.v0ChatId, messageId: app.v0MessageId })
        if (!result.error) {
          const message = result.data
          const failureReason = getAppGenerationBlocker(message)
          if (failureReason) {
            await db.update(generatedApps).set({ status: 'failed', updatedAt: new Date() })
              .where(and(eq(generatedApps.id, app.id), eq(generatedApps.status, 'generating')))
          } else if (message.finishReason === 'stop' && message.filesStatus === 'ready') {
            await db.update(generatedApps).set({
              status: 'ready',
              deploymentUrl: getGeneratedAppShareUrl(app.id),
              updatedAt: new Date(),
            }).where(and(eq(generatedApps.id, app.id), eq(generatedApps.status, 'generating')))
          }
          ;[app] = await db.select().from(generatedApps)
            .where(and(eq(generatedApps.id, appId), eq(generatedApps.userId, current.account.id)))
            .limit(1)
        }
      } catch (error) {
        console.error('Generated app status refresh failed:', error)
      }
    }

    return NextResponse.json({ app: {
      id: app.id,
      title: app.title,
      prompt: app.prompt,
      deploymentUrl: app.deploymentUrl,
      status: app.status,
      failureReason: app.status === 'failed' ? 'The build did not finish successfully. Refine the request and start another build.' : null,
      createdAt: app.createdAt.toISOString(),
    } }, { headers: { 'Cache-Control': 'private, no-store' } })
  } catch (error) {
    console.error('Generated app could not be loaded:', error)
    return NextResponse.json({ error: 'App details could not be loaded. Please try again.' }, { status: 500 })
  }
}
