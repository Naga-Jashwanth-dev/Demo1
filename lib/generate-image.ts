const promptCache = new Map<string, string>();
const userUsage = new Map<string, { count: number; resetAt: number }>();

const DAILY_LIMIT_PER_USER = 5;

export async function generateLowCreditImage(prompt: string, userId = 'guest'): Promise<string> {
  const cleanPrompt = prompt.trim().toLowerCase();

  if (promptCache.has(cleanPrompt)) {
    return promptCache.get(cleanPrompt)!;
  }

  const now = Date.now();
  const record = userUsage.get(userId);
  if (record && now < record.resetAt) {
    if (record.count >= DAILY_LIMIT_PER_USER) {
      throw new Error(`Daily limit reached (${DAILY_LIMIT_PER_USER} images/day). Try again tomorrow.`);
    }
    record.count += 1;
  } else {
    userUsage.set(userId, { count: 1, resetAt: now + 24 * 60 * 60 * 1000 });
  }

  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID?.trim();
  const apiToken = process.env.CLOUDFLARE_API_TOKEN?.trim();
  if (!accountId || !apiToken) {
    throw new Error('Cloudflare image generation is not configured.');
  }

  const response = await fetch(
    `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/ai/run/@cf/black-forest-labs/flux-1-schnell`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        prompt,
        steps: 3,
      }),
    }
  );

  if (!response.ok) {
    throw new Error(`Image generation failed: ${response.statusText}`);
  }

  const data = await response.json();
  const base64Image = `data:image/png;base64,${data.result.image}`;

  promptCache.set(cleanPrompt, base64Image);
  return base64Image;
}
