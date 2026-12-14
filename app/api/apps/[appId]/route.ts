import { NextResponse } from 'next/server';
import { neon } from '@neondatabase/serverless';

const sql = neon(process.env.DATABASE_URL!);

export async function GET(
  req: Request,
  { params }: { params: Promise<{ appId: string }> }
) {
  try {
    const { appId } = await params;
    const rows = await sql`
      SELECT id::text, slug, title, created_at
      FROM published_apps
      WHERE id = ${Number(appId)}
      LIMIT 1
    `;

    if (!rows.length) {
      return NextResponse.json({ error: 'App not found' }, { status: 404 });
    }

    const row = rows[0];
    return NextResponse.json({
      app: {
        id: row.id,
        title: row.title,
        prompt: '',
        deploymentUrl: `https://infinitycoders-ai.cv/p/${row.slug}`,
        status: 'ready',
        createdAt: row.created_at,
      },
    });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: 'Failed to load app' }, { status: 500 });
  }
}
