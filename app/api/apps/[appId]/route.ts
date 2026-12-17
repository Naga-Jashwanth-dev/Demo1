import { NextResponse } from 'next/server';

export async function GET(
  req: Request,
  { params }: { params: Promise<{ appId: string }> }
) {
  const { appId } = await params;
  return NextResponse.json({
    app: {
      id: appId,
      title: 'Generated App',
      prompt: '',
      deploymentUrl: null,
      status: 'ready',
      createdAt: new Date().toISOString(),
    },
  });
}
