import { NextResponse } from 'next/server';
import { generateText } from 'ai';
import LZString from 'lz-string';
import { getChatGroqModels } from '@/lib/ai/groq';

const TAILWIND_SCRIPT = 'https://cdn.' + 'tailwindcss.com';
const GOOGLE_FONTS = 'https://fonts.' + 'https://googleapis.com';
const LUCIDE_SCRIPT = 'https://' + 'https://unpkg.com';
const PUBLIC_BASE = 'https://' + 'infinitycoders-ai.cv/p#';

export async function GET() {
  return NextResponse.json({ apps: [] });
}

export async function POST(req: Request) {
  try {
    const { prompt, title } = await req.json();
    if (!prompt || prompt.trim().length < 20) {
      return NextResponse.json({ error: 'Please provide at least 20 characters.' }, { status: 400 });
    }

    const groqModels = getChatGroqModels(true);
    const appTitle = (title || prompt.slice(0, 40)).trim();

    const { text } = await generateText({
      model: groqModels[0],
      maxOutputTokens: 8000,
      temperature: 0.55,
      system: `You are INFINITY CODERS AI, an elite Full-Stack Product Engineer (on the level of Claude Artifacts, ChatGPT Canvas, and Vercel v0).
Generate a complete, polished, production-grade, self-contained HTML5 web application starting with <!DOCTYPE html>. Never use markdown fences.

MANDATORY <head> ASSETS:
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<script src="${TAILWIND_SCRIPT}"></script>
<link href="${GOOGLE_FONTS}" rel="stylesheet">
<script src="${LUCIDE_SCRIPT}"></script>
<style>body { font-family: 'Inter', sans-serif; }</style>

CLAUDE ARTIFACTS / CHATGPT CANVAS ARCHITECTURE (EVERY FEATURE MUST WORK):
1. Complete Interactive Frontend UI:
   - Modern glassmorphism or clean SaaS/marketplace aesthetic with responsive grids, smooth transitions, hover states, and clear visual hierarchy.
   - Use crisp, explicitly sized inline SVG illustrations (width="64" height="64") inside gradient containers—never broken external image URLs.
2. Real In-Browser Full-Stack Backend & Database Layer:
   - Implement a clean \`window.AppBackend\` class backed by \`localStorage\` that handles full CRUD operations (GET, POST, PUT, DELETE) with realistic async state updates, seed data, search/filtering, sorting, forms, modals, and persistent user state across reloads.
   - Include a sleek floating or top-bar **"Inspect Backend & Source"** button that opens a slide-over drawer showing live API request logs, current JSON database records, and a 1-click **"Download App"** button.
3. Zero Dead Buttons:
   - Every navigation tab, filter pill, search bar, add/edit/delete button, cart/task stepper, and modal close button MUST have working JavaScript event listeners.
   - Call \`lucide.createIcons()\` on load and after every DOM re-render.`,
      prompt: `Build a complete, interactive full-stack web application (UI + simulated REST API + persistent storage) for: ${prompt}`,
    });

    const htmlMatch = text.match(/<!DOCTYPE html>[\s\S]*<\/html>/i);
    let cleanHtml = htmlMatch ? htmlMatch[0] : text.replace(/^```html\n?|```$/g, '').trim();

    cleanHtml = cleanHtml.replace(/<script[^>]*tailwindcss\.com[^>]*><\/script>/gi, '');
    cleanHtml = cleanHtml.replace(
      /<head>/i,
      `<head>\n<script src="${TAILWIND_SCRIPT}"></script>`
    );

    const compressed = LZString.compressToEncodedURIComponent(cleanHtml);
    const id = `app-${Date.now()}`;

    return NextResponse.json({
      app: {
        id,
        title: appTitle,
        prompt,
        deploymentUrl: `${PUBLIC_BASE}${compressed}`,
        status: 'ready',
        createdAt: new Date().toISOString(),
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
