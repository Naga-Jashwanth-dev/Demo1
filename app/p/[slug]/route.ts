import { NextResponse } from 'next/server';
import { neon } from '@neondatabase/serverless';

const sql = neon(process.env.DATABASE_URL!);

export async function GET(
  req: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;
  const rows = await sql`SELECT html_code FROM published_apps WHERE slug = ${slug} LIMIT 1`;

  if (!rows.length) {
    return new NextResponse('App not found', { status: 404 });
  }

  return new NextResponse(rows[0].html_code, {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Content-Security-Policy': 'sandbox allow-scripts allow-forms allow-popups allow-modals',
    },
  });
}
