import { desc, eq } from 'drizzle-orm'
import { NextResponse } from 'next/server'
import { z } from 'zod'
import { getCurrentAccount } from '@/lib/auth/admin'
import { canAccessAdmin } from '@/lib/auth/admin-policy'
import { db } from '@/lib/db'
import { authUsers, generatedApps } from '@/lib/db/schema'
import { isSameOriginRequest } from '@/lib/membership-billing'
import { makeGeneratedProjectPublic, PublicGeneratedAppAccessError } from '@/lib/public-generated-app'
import { v0 } from 'v0'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const actionSchema = z.object({
  appId: z.string().uuid(),
  action: z.enum(['refresh', 'retry', 'cancel', 'redeploy', 'remove-deployment']),
}).strict()

async function requireAdmin() {
  const current = await getCurrentAccount()
  if (!current.authenticated) return { response: NextResponse.json({ error: 'Sign in to continue.' }, { status: 401 }) }
  if (!canAccessAdmin(current.account)) return { response: NextResponse.json({ error: 'Administrator access required.' }, { status: 403 }) }
  return { account: current.account }
}

export async function GET() {
  const access = await requireAdmin()
  if ('response' in access) return access.response

  try {
    const apps = await db.select({
      id: generatedApps.id,
      userId: generatedApps.userId,
      title: generatedApps.title,
      prompt: generatedApps.prompt,
      deploymentId: generatedApps.deploymentId,
      deploymentUrl: generatedApps.deploymentUrl,
      status: generatedApps.status,
      createdAt: generatedApps.createdAt,
      updatedAt: generatedApps.updatedAt,
      ownerName: authUsers.name,
      ownerEmail: authUsers.email,
    }).from(generatedApps)
      .leftJoin(authUsers, eq(generatedApps.userId, authUsers.id))
      .orderBy(desc(generatedApps.createdAt))
      .limit(200)
    return NextResponse.json({ apps })
  } catch (error) {
    console.error('Admin generated apps could not be loaded:', error)
    return NextResponse.json({ error: 'Generated apps could not be loaded.' }, { status: 500 })
  }
}

export async function PATCH(request: Request) {
  const access = await requireAdmin()
  if ('response' in access) return access.response
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: 'Request origin is not allowed.' }, { status: 403 })

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 })
  }
  const parsed = actionSchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: 'Choose a valid app operation.' }, { status: 400 })

  const [app] = await db.select().from(generatedApps).where(eq(generatedApps.id, parsed.data.appId)).limit(1)
  if (!app) return NextResponse.json({ error: 'Generated app not found.' }, { status: 404 })

  try {
    if (parsed.data.action === 'refresh') {
      if (app.status === 'generating' && app.v0MessageId) {
        const result = await v0.messages.get({ chatId: app.v0ChatId, messageId: app.v0MessageId })
        if (result.error) throw result.error
        const message = result.data
        if (message.finishReason === 'error' || message.filesStatus === 'failed') {
          await db.update(generatedApps).set({ status: 'failed', updatedAt: new Date() }).where(eq(generatedApps.id, app.id))
        } else if (message.finishReason && message.filesStatus === 'ready') {
          const deployment = await v0.chats.deploy({ chatId: app.v0ChatId })
          if (deployment.error) throw deployment.error
          await db.update(generatedApps).set({ deploymentId: deployment.data.deploymentId, status: 'deploying', updatedAt: new Date() }).where(eq(generatedApps.id, app.id))
        }
      } else if (app.status === 'deploying' && app.deploymentId) {
        const token = process.env.VERCEL_PERSONAL_ACCESS_TOKEN?.trim() || process.env.VERCEL_TOKEN?.trim()
        if (!token) return NextResponse.json({ error: 'Vercel deployment management is not configured.' }, { status: 503 })
        const response = await fetch(`https://api.vercel.com/v13/deployments/${encodeURIComponent(app.deploymentId)}`, {
          headers: { Authorization: `Bearer ${token}` }, cache: 'no-store', signal: AbortSignal.timeout(10000),
        })
        if (response.ok) {
          const deployment = await response.json() as { readyState?: string; url?: string; projectId?: string; teamId?: string }
          const deploymentUrl = typeof deployment.url === 'string' && /^[-a-zA-Z0-9.]+$/.test(deployment.url) ? `https://${deployment.url}` : null
          if (deployment.readyState === 'READY' && deploymentUrl) {
            try {
              await makeGeneratedProjectPublic(deployment, token)
            } catch (error) {
              if (error instanceof PublicGeneratedAppAccessError && error.status < 500) {
                await db.update(generatedApps).set({ status: 'failed', updatedAt: new Date() }).where(eq(generatedApps.id, app.id))
              }
              throw error
            }
            await db.update(generatedApps).set({ status: 'ready', deploymentUrl, updatedAt: new Date() }).where(eq(generatedApps.id, app.id))
          } else if (['ERROR', 'CANCELED', 'BLOCKED'].includes(deployment.readyState ?? '')) {
            await db.update(generatedApps).set({ status: 'failed', updatedAt: new Date() }).where(eq(generatedApps.id, app.id))
          }
        } else if ([401, 403, 404].includes(response.status)) {
          await db.update(generatedApps).set({ status: 'failed', updatedAt: new Date() }).where(eq(generatedApps.id, app.id))
        } else {
          return NextResponse.json({ error: 'Deployment status could not be refreshed.' }, { status: 502 })
        }
      }
      return NextResponse.json({ refreshed: true })
    }

    if (parsed.data.action === 'retry') {
      const result = await v0.chats.createAsync({
        message: `Build a polished, production-ready app that directly fulfills this request. Prioritize a complete, usable first version with responsive design, accessibility, and secure defaults. Avoid unnecessary features or overengineering. User request: ${app.prompt}`,
        title: app.title,
        modelConfiguration: { modelId: 'v0-max-fast', imageGenerations: false },
        privacy: 'unlisted',
      })
      if (result.error) throw result.error
      const [updated] = await db.update(generatedApps).set({
        v0ChatId: result.data.chatId,
        v0MessageId: result.data.messageId,
        deploymentId: null,
        deploymentUrl: null,
        status: 'generating',
        updatedAt: new Date(),
      }).where(eq(generatedApps.id, app.id)).returning({ id: generatedApps.id, status: generatedApps.status })
      return NextResponse.json({ app: updated })
    }

    if (parsed.data.action === 'cancel') {
      if (app.deploymentId) {
        const token = process.env.VERCEL_PERSONAL_ACCESS_TOKEN?.trim() || process.env.VERCEL_TOKEN?.trim()
        if (!token) return NextResponse.json({ error: 'Vercel deployment management is not configured.' }, { status: 503 })
        const response = await fetch(`https://api.vercel.com/v13/deployments/${encodeURIComponent(app.deploymentId)}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
          cache: 'no-store',
          signal: AbortSignal.timeout(10000),
        })
        if (!response.ok && response.status !== 404) return NextResponse.json({ error: 'The deployment could not be canceled.' }, { status: 502 })
      } else {
        const result = await v0.chats.delete({ chatId: app.v0ChatId })
        if (result.error) throw result.error
      }
      const [updated] = await db.update(generatedApps).set({ status: 'failed', updatedAt: new Date() })
        .where(eq(generatedApps.id, app.id)).returning({ id: generatedApps.id, status: generatedApps.status })
      return NextResponse.json({ app: updated })
    }

    if (parsed.data.action === 'redeploy') {
      const result = await v0.chats.deploy({ chatId: app.v0ChatId })
      if (result.error) throw result.error
      const [updated] = await db.update(generatedApps).set({
        deploymentId: result.data.deploymentId,
        deploymentUrl: null,
        status: 'deploying',
        updatedAt: new Date(),
      }).where(eq(generatedApps.id, app.id)).returning({ id: generatedApps.id, status: generatedApps.status })
      return NextResponse.json({ app: updated })
    }

    if (!app.deploymentId) return NextResponse.json({ error: 'This app does not have a deployment to remove.' }, { status: 400 })
    const token = process.env.VERCEL_PERSONAL_ACCESS_TOKEN?.trim() || process.env.VERCEL_TOKEN?.trim()
    if (!token) return NextResponse.json({ error: 'Vercel deployment management is not configured.' }, { status: 503 })
    const response = await fetch(`https://api.vercel.com/v13/deployments/${encodeURIComponent(app.deploymentId)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store',
      signal: AbortSignal.timeout(10000),
    })
    if (!response.ok && response.status !== 404) return NextResponse.json({ error: 'The deployment could not be removed.' }, { status: 502 })
    const [updated] = await db.update(generatedApps).set({
      deploymentId: null,
      deploymentUrl: null,
      status: 'failed',
      updatedAt: new Date(),
    }).where(eq(generatedApps.id, app.id)).returning({ id: generatedApps.id, status: generatedApps.status })
    return NextResponse.json({ app: updated })
  } catch (error) {
    console.error('Admin generated app operation failed:', error)
    return NextResponse.json({ error: 'The app operation failed. Please try again.' }, { status: 502 })
  }
}
