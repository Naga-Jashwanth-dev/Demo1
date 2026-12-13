import { NextResponse } from 'next/server';
import { generateLowCreditImage } from '@/lib/generate-image';

export async function POST(req: Request) {
  try {
    const { prompt, userId } = await req.json();

    if (!prompt || prompt.length < 3) {
      return NextResponse.json({ error: 'Please enter a descriptive prompt.' }, { status: 400 });
    }

    const imageUrl = await generateLowCreditImage(prompt, userId || 'guest');
    return NextResponse.json({ imageUrl });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to generate image' }, { status: 429 });
  }
}
