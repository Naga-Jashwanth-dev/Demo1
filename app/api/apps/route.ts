import { NextResponse } from 'next/server';
import { generateText } from 'ai';
import LZString from 'lz-string';
import { getChatGroqModels } from '@/lib/ai/groq';

const TAILWIND_SCRIPT = 'https://cdn.' + 'tailwindcss.com';
const LUCIDE_SCRIPT = 'https://' + 'https://unpkg.com';
const PUBLIC_BASE = 'https://' + 'infinitycoders-ai.cv/p#';
const PEXELS_BASE = 'https://images.' + 'https://pexels.com';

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
      maxOutputTokens: 3000,
      temperature: 0.6,
      system: `You are INFINITY CODERS AI. Return ONLY a valid JSON object (no markdown fences) describing a rich application tailored to the user's prompt.
Allowed imageKey values: "headphones", "laptop", "phone", "watch", "shoes", "fashion", "home", "food", "fitness", "books".
JSON schema:
{
  "appName": "string",
  "heroBadge": "string",
  "heroTitle": "string",
  "heroSubtitle": "string",
  "heroImageKey": "one of the allowed imageKey values",
  "actionLabel": "Cart or Saved or Bookings",
  "items": [
    {
      "id": "1",
      "title": "string",
      "category": "string (use 4 distinct categories across 8 items)",
      "price": 99.99,
      "rating": "4.8",
      "badge": "20% OFF",
      "imageKey": "matching allowed imageKey",
      "description": "1-sentence description"
    }
  ]
}
Generate 8 rich items matching the user's prompt.`,
      prompt: `Generate the complete JSON specification for: ${prompt}`,
    });

    const start = text.indexOf('{');
    const end = text.lastIndexOf('}');
    const jsonText = start !== -1 && end !== -1 ? text.slice(start, end + 1) : text;
    const spec = JSON.parse(jsonText);
    if (!spec.appName) spec.appName = appTitle;

    const compressed = LZString.compressToEncodedURIComponent(JSON.stringify(spec));

    return NextResponse.json({
      app: {
        id: `app-${Date.now()}`,
        title: spec.appName,
        prompt,
        deploymentUrl: 'https://infinitycoders-ai.cv' + '/p#' + compressed,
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
