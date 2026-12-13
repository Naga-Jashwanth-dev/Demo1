import { NextResponse } from 'next/server';
import { createGroq } from '@ai-sdk/groq';
import { generateText } from 'ai';

const groq = createGroq({ apiKey: process.env.GROQ_API_KEY });

export async function POST(req: Request) {
  try {
    const { prompt } = await req.json();
    if (!prompt) {
      return NextResponse.json({ error: 'Describe the app you want to build' }, { status: 400 });
    }

    const { text } = await generateText({
      model: groq('llama-3.3-70b-versatile'),
      system: `You are an expert web app builder. Return ONLY a complete, valid, self-contained HTML5 document.
      - Include <script src="https://tailwindcss.com"></script> in <head> for styling.
      - Include all JavaScript inside <script> tags so the app is 100% interactive.
      - Do NOT wrap the output in markdown code blocks (\`\`\`html). Return raw HTML only.`,
      prompt: `Build a complete, polished, responsive web app for: ${prompt}`,
    });

    const cleanHtml = text.replace(/^```html\n?|```$/g, '').trim();
    return NextResponse.json({ htmlCode: cleanHtml });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: 'Failed to generate app' }, { status: 500 });
  }
}
