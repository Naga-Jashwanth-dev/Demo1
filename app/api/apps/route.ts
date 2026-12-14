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
      maxOutputTokens: 8000,
      temperature: 0.7,
      system: `You are an elite Principal UI/UX Engineer and Full-Stack Web Developer (like v0 / Lovable).
Build a complete, rich, production-grade, interactive single-file web application.

CRITICAL TECHNICAL RULES:
1. Output ONLY raw, valid HTML5 starting with <!DOCTYPE html>. Never include markdown fences (\`\`\`html) or explanations.
2. You MUST include this exact Tailwind CDN script in <head>:
   <script src="https://tailwindcss.com"></script>
3. Also include Google Fonts ('Plus Jakarta Sans' or 'Inter') and Lucide icons via CDN:
   <script src="https://unpkg.com"></script>
   (Call lucide.createIcons() at the bottom of your <script> and whenever DOM updates).

DESIGN & COMPLETENESS STANDARDS (NEVER BUILD A MINIMAL SKELETON):
- Build a full, multi-section, visually stunning interface with polished typography, shadows, gradients, rounded-2xl cards, hover transitions, and a cohesive modern color palette.
- Include realistic, rich sample data (e.g., 8+ detailed items/products/cards with realistic titles, descriptions, prices/metrics, badges, and clean SVG illustrations or Unsplash photos via https://unsplash.com...).
- Every button, tab, search bar, filter, modal, drawer (like a slide-over shopping cart or detail panel), and form MUST be 100% functional using clean vanilla JavaScript inside <script>.
- Include a sticky glassmorphism navbar, a compelling hero or dashboard header, interactive main workspace, and a clean footer.`,
      prompt: `Create a complete, professional, fully interactive web application for: ${prompt}`,
    });

    // Extract clean HTML even if the model wraps it in markdown
    const htmlMatch = text.match(/<!DOCTYPE html>[\s\S]*<\/html>/i);
    const cleanHtml = htmlMatch ? htmlMatch[0] : text.replace(/^```html\n?|```$/g, '').trim();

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
