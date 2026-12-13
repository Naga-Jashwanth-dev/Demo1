import { NextResponse } from 'next/server'
import { proxyGeneratedAppPreview } from '@/lib/v0-preview'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

type RouteContext = { params: Promise<{ appId: string; path?: string[] }> }

async function handler(request: Request, { params }: RouteContext) {
  const { appId, path = [] } = await params
  try {
    return await proxyGeneratedAppPreview(request, appId, path)
  } catch (error) {
    console.error('Generated app preview could not be proxied:', error)
    return NextResponse.json({ error: 'This app preview is temporarily unavailable.' }, {
      status: 503,
      headers: { 'Cache-Control': 'no-store' },
    })
  }
}

export {
  handler as DELETE,
  handler as GET,
  handler as HEAD,
  handler as OPTIONS,
  handler as PATCH,
  handler as POST,
  handler as PUT,
}
