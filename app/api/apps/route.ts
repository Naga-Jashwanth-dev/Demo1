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
      temperature: 0.65,
      system: `You are a Principal Frontend Architect building commercial-grade marketplaces and web apps like Flipkart, Amazon, and Linear.
Output ONLY a complete, valid, self-contained HTML5 document starting with <!DOCTYPE html>. Never wrap in markdown code fences.

MANDATORY <head> TAGS (EXACT URLS):
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<script src="https://tailwindcss.com"></script>
<link href="https://googleapis.com" rel="stylesheet">
<script src="https://unpkg.com"></script>
<style>body { font-family: 'Inter', sans-serif; background-color: #f1f3f6; }</style>

ZERO-RATE-LIMIT SUBJECT-MATCHED VISUALS (NEVER USE pollinations.ai OR picsum.photos):
- External AI image URLs get rate-limited when loading multiple cards.
- Instead, for EVERY product card and promotional banner, render a vibrant gradient showcase box (aspect-[4/3] rounded-xl flex items-center justify-center relative overflow-hidden) containing a custom, multi-color, detailed inline SVG illustration depicting that EXACT product (e.g., detailed over-ear headphones SVG for Headphones, modern smartphone SVG for Phone, running sneaker SVG for Shoes, smartwatch SVG for Watch, laptop SVG for Laptop, etc.) with soft drop-shadow and subtle background shapes.
- Every item's SVG illustration MUST visually match its product title.

COMMERCIAL MARKETPLACE UI STRUCTURE (FLIPKART / AMAZON GRADE):
1. Sticky Top Header (bg-white shadow-sm sticky top-0 z-40):
   - Brand logo pill (bg-yellow-400 text-blue-950 font-extrabold px-3 py-1.5 rounded-lg) + secondary badge
   - Wide rounded search bar (border-2 border-blue-500 rounded-xl flex-1) with live search filtering
   - Login button (opens working Login modal) and Cart button with live red counter badge (opens slide-over Cart drawer)
2. Horizontal Category Strip (bg-white border-b overflow-x-auto flex justify-between px-6 py-3):
   - 8–10 clickable category buttons with Lucide icons on top and labels underneath (For You, Fashion, Mobiles, Electronics, Home, Appliances, Sports, Books) that filter products when clicked
3. 3-Column Promotional Hero Banner Grid (grid-cols-1 md:grid-cols-3 gap-4 px-6 mt-4):
   - 3 rich gradient promo cards (dark slate/blue, warm rose/amber, emerald/teal) with bold white headline, price/offer callout, badge, and custom SVG illustration on the right
4. Main Product Grid Section (bg-white mx-6 mt-5 p-6 rounded-2xl shadow-sm):
   - Section heading ("Popular picks" / "Top Deals") + responsive grid (grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5)
   - At least 8–12 detailed product cards with gradient SVG showcase box, red discount pill, green rating badge (e.g. 4.6 ★), bold price + strikethrough MRP, and full-width indigo/blue "Add to Cart" button
5. Interactive Slide-Over Cart Drawer & Login Modal:
   - Working add/remove/quantity +/- buttons, live subtotal, and order confirmation toast
   - Call lucide.createIcons() on DOMContentLoaded and after every re-render.`,
      prompt: `Create a complete, commercial-grade, visually polished interactive web application for: ${prompt}`,
    });

    const htmlMatch = text.match(/<!DOCTYPE html>[\s\S]*<\/html>/i);
    let cleanHtml = htmlMatch ? htmlMatch[0] : text.replace(/^```html\n?|```$/g, '').trim();

    // Remove any malformed Tailwind script and inject the exact working CDN URL
    cleanHtml = cleanHtml.replace(/<script[^>]*tailwindcss\.com[^>]*><\/script>/gi, '');
    cleanHtml = cleanHtml.replace(
      /<head>/i,
      '<head>\n<script src="https://tailwindcss.com"></script>'
    );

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
