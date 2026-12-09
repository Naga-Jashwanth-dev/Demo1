import { and, eq, inArray, isNull } from 'drizzle-orm'
import { NextResponse } from 'next/server'
import { getCurrentAccount } from '@/lib/auth/admin'
import { db } from '@/lib/db'
import { generatedApps } from '@/lib/db/schema'
import { getAppGenerationBlocker } from '@/lib/app-builder-generation'
import { makeGeneratedProjectPublic, PublicGeneratedAppAccessError } from '@/lib/public-generated-app'
import { v0 } from 'v0'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

function toPublicUrl(hostname: unknown) {
  if (typeof hostname !== 'string' || !hostname.trim()) return null
  try {
    const parsed = new URL(`https://${hostname.trim()}`)
    if (parsed.protocol !== 'https:' || parsed.username || parsed.password || parsed.pathname !== '/') return null
    return parsed.toString().replace(/\/$/, '')
  } catch {
    return null
  }
}

export async function GET(_request: Request, { params }: { params: Promise<{ appId: string }> }) {
  const current = await getCurrentAccount()
  const userId = current.account?.id
  if (!current.authenticated || !userId) {
    return NextResponse.json({ error: 'Sign in to view this app.' }, { status: 401 })
  }

  const { appId } = await params
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(appId)) {
    return NextResponse.json({ error: 'This generated app was not found.' }, { status: 404 })
  }

  const [app] = await db.select({
    id: generatedApps.id,
    title: generatedApps.title,
    prompt: generatedApps.prompt,
    v0ChatId: generatedApps.v0ChatId,
    v0MessageId: generatedApps.v0MessageId,
    deploymentId: generatedApps.deploymentId,
    deploymentUrl: generatedApps.deploymentUrl,
    status: generatedApps.status,
    createdAt: generatedApps.createdAt,
  }).from(generatedApps)
    .where(and(eq(generatedApps.id, appId), eq(generatedApps.userId, userId)))
    .limit(1)

  if (!app) return NextResponse.json({ error: 'This generated app was not found.' }, { status: 404 })

  let failureReason: string | null = null
  try {
    if ((app.status === 'generating' || app.status === 'failed') && app.v0MessageId && process.env.V0_API_KEY?.trim()) {
      const messageResult = await v0.messages.get({ chatId: app.v0ChatId, messageId: app.v0MessageId })
      if (messageResult.error) throw messageResult.error
      const message = messageResult.data
      failureReason = getAppGenerationBlocker(message)
      if (app.status === 'generating' && failureReason) {
        await db.update(generatedApps).set({ status: 'failed', updatedAt: new Date() })
          .where(and(eq(generatedApps.id, app.id), eq(generatedApps.userId, userId), eq(generatedApps.status, 'generating')))
      }
      if (app.status === 'generating' && !failureReason && message.finishReason === 'stop' && message.filesStatus === 'ready') {
        const [claim] = await db.update(generatedApps)
          .set({ status: 'deploying', updatedAt: new Date() })
          .where(and(eq(generatedApps.id, app.id), eq(generatedApps.userId, userId), eq(generatedApps.status, 'generating')))
          .returning({ id: generatedApps.id })

        if (claim) {
          const deploymentResult = await v0.chats.deploy({ chatId: app.v0ChatId })
          if (deploymentResult.error) throw deploymentResult.error
          const deployment = deploymentResult.data
          await db.update(generatedApps)
            .set({ deploymentId: deployment.deploymentId, updatedAt: new Date() })
            .where(and(eq(generatedApps.id, app.id), eq(generatedApps.userId, userId)))
        }
      }
    }

    const [latest] = await db.select({
      id: generatedApps.id,
      title: generatedApps.title,
      prompt: generatedApps.prompt,
      deploymentId: generatedApps.deploymentId,
      deploymentUrl: generatedApps.deploymentUrl,
      status: generatedApps.status,
      createdAt: generatedApps.createdAt,
    }).from(generatedApps)
      .where(and(eq(generatedApps.id, app.id), eq(generatedApps.userId, userId)))
      .limit(1)

    const vercelToken = process.env.VERCEL_PERSONAL_ACCESS_TOKEN?.trim() || process.env.VERCEL_TOKEN?.trim()
    if (latest?.status === 'deploying' && latest.deploymentId && vercelToken) {
      const response = await fetch(`https://api.vercel.com/v13/deployments/${encodeURIComponent(latest.deploymentId)}`, {
        headers: { Authorization: `Bearer ${vercelToken}` },
        cache: 'no-store',
        signal: AbortSignal.timeout(10000),
      })

      if (response.ok) {
        const deployment = await response.json() as { readyState?: string; url?: string; projectId?: string; teamId?: string }
        const publicUrl = toPublicUrl(deployment.url)
        if (deployment.readyState === 'READY' && publicUrl) {
          await makeGeneratedProjectPublic(deployment, vercelToken)
          await db.update(generatedApps).set({ deploymentUrl: publicUrl, status: 'ready', updatedAt: new Date() })
            .where(and(eq(generatedApps.id, latest.id), eq(generatedApps.userId, userId)))
        } else if (deployment.readyState === 'ERROR' || deployment.readyState === 'CANCELED' || deployment.readyState === 'BLOCKED' || (deployment.readyState === 'READY' && !publicUrl)) {
          await db.update(generatedApps).set({ status: 'failed', updatedAt: new Date() })
            .where(and(eq(generatedApps.id, latest.id), eq(generatedApps.userId, userId)))
        }
      } else if ([401, 403, 404].includes(response.status)) {
        await db.update(generatedApps).set({ status: 'failed', updatedAt: new Date() })
          .where(and(eq(generatedApps.id, latest.id), eq(generatedApps.userId, userId)))
      }
    }

    const [result] = await db.select({
      id: generatedApps.id,
      title: generatedApps.title,
      prompt: generatedApps.prompt,
      deploymentUrl: generatedApps.deploymentUrl,
      status: generatedApps.status,
      createdAt: generatedApps.createdAt,
    }).from(generatedApps)
      .where(and(eq(generatedApps.id, app.id), eq(generatedApps.userId, userId)))
      .limit(1)

    return NextResponse.json({ app: { ...result, failureReason } })
  } catch (error) {
    console.error('Generated app status could not be refreshed:', error)
    if (error instanceof PublicGeneratedAppAccessError && error.status < 500) {
      await db.update(generatedApps).set({ status: 'failed', updatedAt: new Date() })
        .where(and(eq(generatedApps.id, app.id), eq(generatedApps.userId, userId), inArray(generatedApps.status, ['generating', 'deploying'])))
    } else {
      await db.update(generatedApps).set({ status: 'failed', updatedAt: new Date() })
        .where(and(eq(generatedApps.id, app.id), eq(generatedApps.userId, userId), inArray(generatedApps.status, ['generating', 'deploying']), isNull(generatedApps.deploymentId)))
    }
    return NextResponse.json({ error: 'The build status could not be refreshed. Try again shortly.' }, { status: 502 })
  }
}
