import { getGeneratedAppPreviewOrigin } from '@/lib/public-generated-app'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(request: Request, { params }: { params: Promise<{ appId: string }> }) {
  const { appId } = await params
  const previewOrigin = getGeneratedAppPreviewOrigin()
  if (
    !previewOrigin
    || new URL(request.url).origin !== previewOrigin
    || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(appId)
  ) {
    return new Response('Not found.', { status: 404 })
  }

  const previewPath = `/api/v0-preview/${encodeURIComponent(appId)}`
  return new Response(`<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="refresh" content="2;url=${previewPath}"><title>Preview loading</title></head><body><p>Preparing your app preview…</p></body></html>`, {
    headers: {
      'Cache-Control': 'no-store',
      'Content-Type': 'text/html; charset=utf-8',
    },
  })
}
