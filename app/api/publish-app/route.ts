import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { publishedApps } from '@/lib/db/schema'

export async function POST(req: Request) {
  if (!process.env.DATABASE_URL) {
    return NextResponse.json({ error: 'Publishing is temporarily unavailable.' }, { status: 503 })
  }

  let body: unknown
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: 'Request body must be valid JSON.' }, { status: 400 })
  }

  if (!body || typeof body !== 'object') {
    return NextResponse.json({ error: 'A title and HTML app are required.' }, { status: 400 })
  }

  const { title, htmlCode } = body as { title?: unknown; htmlCode?: unknown }
  if (typeof htmlCode !== 'string' || htmlCode.length === 0 || htmlCode.length > 1_000_000) {
    return NextResponse.json({ error: 'HTML app must be between 1 byte and 1 MB.' }, { status: 400 })
  }
  if (title !== undefined && (typeof title !== 'string' || title.length > 120)) {
    return NextResponse.json({ error: 'Title must be a string of at most 120 characters.' }, { status: 400 })
  }

  const normalizedTitle = title?.trim() || 'Untitled App'
  const titleSlug = normalizedTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'app'
  const slug = `${titleSlug}-${crypto.randomUUID().slice(0, 8)}`

  try {
    await db.insert(publishedApps).values({ slug, title: normalizedTitle, htmlCode })
  } catch (error) {
    console.error('Failed to save published app', error)
    return NextResponse.json({ error: 'Unable to publish app right now.' }, { status: 500 })
  }

  return NextResponse.json({
    publicUrl: `https://infinitycoders-ai.cv/${slug}`,
  }, { status: 201 })
}
