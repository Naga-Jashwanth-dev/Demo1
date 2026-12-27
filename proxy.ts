import { NextResponse, type NextRequest } from 'next/server'
import { getGeneratedAppPreviewOrigin } from '@/lib/public-generated-app'

const previewDocumentPath = /^\/api\/v0-preview\/([0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})(?:\/|$)/i

export function proxy(request: NextRequest) {
  const previewOrigin = getGeneratedAppPreviewOrigin()
  if (!previewOrigin || request.nextUrl.origin !== previewOrigin) return NextResponse.next()

  if (request.nextUrl.pathname.startsWith('/api/v0-preview/')) return NextResponse.next()

  const referer = request.headers.get('referer')
  if (!referer || !URL.canParse(referer)) return new NextResponse('Not found.', { status: 404 })

  const refererUrl = new URL(referer)
  if (refererUrl.origin !== previewOrigin) return new NextResponse('Not found.', { status: 404 })

  const appId = refererUrl.pathname.match(previewDocumentPath)?.[1]
  if (!appId) return new NextResponse('Not found.', { status: 404 })

  const proxyUrl = request.nextUrl.clone()
  proxyUrl.pathname = `/api/v0-preview/${appId}${request.nextUrl.pathname}`
  return NextResponse.redirect(proxyUrl, 307)
}

export const config = {
  matcher: ['/((?!_next/static|_next/image).*)'],
}
