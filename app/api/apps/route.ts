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
      deploymentUrl: `https://infinitycoders-ai.cv/p/${row.slug}`,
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
      temperature: 0.65,
      system: `You are a Principal Frontend Architect building commercial-grade web apps (like Flipkart, Amazon, Linear, or Airbnb).
Output ONLY a complete, valid, self-contained HTML5 document starting with <!DOCTYPE html>. Never use markdown code fences.

MANDATORY ASSETS IN <head> (COPY EXACTLY):
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<script src="https://tailwindcss.com"></script>
<link href="https://googleapis.com" rel="stylesheet">
<script src="https://unpkg.com"></script>
<style>body { font-family: 'Inter', sans-serif; }</style>

EXACT SUBJECT-MATCHED IMAGE RULES (NEVER USE RANDOM LANDSCAPES):
- NEVER use picsum.photos or fake Unsplash IDs.
- For EVERY product card, hero banner, or item image, generate an exact subject-matched studio photo URL using Pollinations:
  https://pollinations.ai
  (Example for "Wireless Headphones": https://pollinations.ai)
  (Example for "Running Shoes": https://pollinations.ai)
- Always include loading="lazy" and onerror="this.src='https://placehold.co'" on every <img> tag.

COMMERCIAL UI ARCHITECTURE (BUILD FULL SECTIONS, NEVER A PLAIN LIST):
1. Top Navigation Header: Brand logo badge, wide rounded search bar with live filtering, Login modal button, and Cart/Action button with live item counter badge.
2. Horizontal Category Strip: 8–10 clickable category icon pills (with Lucide icons) that filter the grid below.
3. Promotional Banner Grid / Hero Carousel: 2–3 vibrant gradient promotional cards with bold typography, offers/badges, and CTA buttons.
4. Multi-Column Responsive Card Grid (grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5): At least 8–12 rich product/item cards with aspect-[4/3] object-cover images, discount pills, green rating badges (e.g. 4.6 ★), strikethrough original prices, and working "Add to Cart" / action buttons.
5. Interactive Modals & Drawers: Include a working slide-over Cart/Detail drawer (with quantity +/-, remove, total calculation, and checkout confirmation) AND a working Login/Signup modal.
6. Call lucide.createIcons() on page load and after every DOM re-render.`,
      prompt: `Build a complete, commercial-grade, visually rich, interactive web application for: ${prompt}`,
    });

    const htmlMatch = text.match(/<!DOCTYPE html>[\s\S]*<\/html>/i);
    let cleanHtml = htmlMatch ? htmlMatch[0] : text.replace(/^```html\n?|```$/g, '').trim();

    if (!cleanHtml.includes('https://tailwindcss.com')) {
      cleanHtml = cleanHtml.replace(
        /<head>/i,
        '<head><script src="https://tailwindcss.com"></script>'
      );
    }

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
        deploymentUrl: `https://infinitycoders-ai.cv/p/${row.slug}`,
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
