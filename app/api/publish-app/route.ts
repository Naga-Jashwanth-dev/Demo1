import { NextResponse } from 'next/server';
import { neon } from '@neondatabase/serverless';

const sql = neon(process.env.DATABASE_URL!);

export async function POST(req: Request) {
  const { title, htmlCode } = await req.json();
  const slug = `${(title || 'app').toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Math.random().toString(36).substring(2, 6)}`;

  await sql`
    INSERT INTO published_apps (slug, title, html_code)
    VALUES (${slug}, ${title || 'Untitled App'}, ${htmlCode})
  `;

  return NextResponse.json({
    publicUrl: `https://infinitycoders-ai.cv{slug}`,
  });
}
