import { NextResponse } from 'next/server';
import { generateText } from 'ai';
import { neon } from '@neondatabase/serverless';
import { getChatGroqModels } from '@/lib/ai/groq';

export async function GET() {
  try {
    if (!process.env.DATABASE_URL) {
      return NextResponse.json({ error: 'DATABASE_URL is missing in Vercel' }, { status: 500 });
    }
    const sql = neon(process.env.DATABASE_URL);
    const rows = await sql`
      SELECT id::text, slug, title, created_at
      FROM published_apps
      ORDER BY created_at DESC
      LIMIT 20
    `;

    const apps = rows.map((row) => ({
      id: row.id,
      title: row.title || 'Untitled App',
      prompt: '',
      deploymentUrl: `https://infinitycoders-ai.cv{row.slug}`,
      status: 'ready',
      createdAt: row.created_at,
    }));

    return NextResponse.json({ apps });
  } catch (error: any) {
    console.error('GET /api/apps error:', error);
    return NextResponse.json({ error: error?.message || 'Could not load apps' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    if (!process.env.DATABASE_URL) {
      return NextResponse.json({ error: 'DATABASE_URL is missing in Vercel' }, { status: 500 });
    }

    const { prompt, title } = await req.json();
    if (!prompt || prompt.trim().length < 20) {
      return NextResponse.json({ error: 'Please provide at least 20 characters.' }, { status: 400 });
    }

    const sql = neon(process.env.DATABASE_URL);
    const groqModels = getChatGroqModels(true);

    const appTitle = (title || prompt.slice(0, 40)).trim();
    const slug = `${appTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Math.random().toString(36).substring(2, 6)}`;

    const { text } = await generateText({
      model: groqModels[0],
      system: `You are an expert web app builder. Return ONLY a complete, valid, self-contained HTML5 document.
      - Include <script src="https://tailwindcss.com"></script> in <head> for styling.
      - Include all JavaScript inside <script> tags so the app is 100% interactive.
      - Do NOT wrap the output in markdown code blocks (\`\`\`html). Return raw HTML only.`,
      prompt: `Build a complete, polished, responsive web app for: ${prompt}`,
    });

    const cleanHtml = text.replace(/^```html\n?|```$/g, '').trim();

    const inserted = await sql`
      INSERT INTO published_apps (slug, title, html_code)
      VALUES (${slug}, ${appTitle}, ${cleanHtml})
      RETURNING id::text, slug, title, created_at
    `;

    const row = inserted[0];
    return NextResponse.json({
      app: {
        id: row.id,
        title: row.title,
        prompt,
        deploymentUrl: `https://infinitycoders-ai.cv{row.slug}`,
        status: 'ready',
        createdAt: row.created_at,
      },
    });
  } catch (error: any) {
    console.error('POST /api/apps error:', error);
    return NextResponse.json(
      { error: error?.message || 'The app build could not be started. Please try again.' },
      { status: 500 }
    );
  }
}
