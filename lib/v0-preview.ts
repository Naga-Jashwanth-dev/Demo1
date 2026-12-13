import { and, eq } from 'drizzle-orm'
import { fetchPreview, v0, type ChatsGetPreviewResponse } from 'v0'
import { db } from '@/lib/db'
import { generatedApps } from '@/lib/db/schema'
import { getGeneratedAppPreviewOrigin } from '@/lib/public-generated-app'

type Preview = NonNullable<ChatsGetPreviewResponse>
type CachedPreview = { preview: Preview; expiresAt: number }

const previewCache = new Map<string, CachedPreview>()
const trustedHostSetup = new Map<string, Promise<void>>()

async function ensurePreviewHostTrusted(hostname: string) {
  const current = await v0.settings.getPreviewHosts()
  if (current.error) throw new Error(current.error.message)
  if (current.data.hosts.includes(hostname)) return

  const added = await v0.settings.appendPreviewHosts({ hosts: [hostname] })
  if (!added.error) return

  const latest = await v0.settings.getPreviewHosts()
  if (latest.error || !latest.data.hosts.includes(hostname)) {
    throw new Error(added.error.message)
  }
}

function trustPreviewHost(hostname: string) {
  const pending = trustedHostSetup.get(hostname)
  if (pending) return pending

  const setup = ensurePreviewHostTrusted(hostname)
  trustedHostSetup.set(hostname, setup)
  void setup.catch(() => trustedHostSetup.delete(hostname))
  return setup
}

async function getPreview(chatId: string) {
  const cached = previewCache.get(chatId)
  if (cached && cached.expiresAt - Date.now() > 60_000) return cached.preview

  const result = await v0.chats.getPreview({ chatId })
  if (result.error) throw new Error(result.error.message)
  const preview = result.data
  if (!preview) {
    previewCache.delete(chatId)
    return null
  }

  if (previewCache.size >= 100) {
    const oldestKey = previewCache.keys().next().value
    if (oldestKey) previewCache.delete(oldestKey)
  }
  previewCache.set(chatId, { preview, expiresAt: new Date(preview.expiresAt).getTime() })
  return preview
}

export async function proxyGeneratedAppPreview(request: Request, appId: string, path: string[] = []) {
  const previewOrigin = getGeneratedAppPreviewOrigin()
  if (!previewOrigin || new URL(request.url).origin !== previewOrigin) {
    return new Response('Not found.', { status: 404 })
  }

  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(appId)) {
    return new Response('Not found.', { status: 404 })
  }

  const [app] = await db.select({ chatId: generatedApps.v0ChatId })
    .from(generatedApps)
    .where(and(eq(generatedApps.id, appId), eq(generatedApps.status, 'ready')))
    .limit(1)
  if (!app) return new Response('Not found.', { status: 404 })

  const hostname = new URL(previewOrigin).hostname
  await trustPreviewHost(hostname)
  const preview = await getPreview(app.chatId)
  const fallbackUrl = new URL(`/api/v0-preview/${encodeURIComponent(appId)}/loading`, previewOrigin)

  return fetchPreview({
    request,
    preview,
    path,
    fallbackUrl,
    onPreviewRefresh: () => {
      previewCache.delete(app.chatId)
    },
  })
}
