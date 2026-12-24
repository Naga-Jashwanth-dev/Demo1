const promptCache = new Map<string, string>();
const userUsage = new Map<string, { count: number; resetAt: number }>();

const DAILY_LIMIT_PER_USER = 5;
const MAX_PROMPT_CACHE_ENTRIES = 100;
const MAX_TRACKED_USERS = 5000;
const PROVIDER_TIMEOUT_MS = 30_000;

function trimOldestEntries<K, V>(map: Map<K, V>, maxEntries: number) {
  while (map.size > maxEntries) {
    const oldestKey = map.keys().next().value;
    if (oldestKey === undefined) break;
    map.delete(oldestKey);
  }
}

async function requestImageFromProvider(accountId: string, apiToken: string, prompt: string) {
  const attempts = 2;
  let lastError: Error | null = null;

  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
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
          signal: AbortSignal.timeout(PROVIDER_TIMEOUT_MS),
        }
      );

      if (response.ok) {
        const data = await response.json();
        if (data?.result?.image) return String(data.result.image);
        lastError = new Error('Image generation returned an empty result.');
      } else {
        lastError = new Error(`Image generation failed: ${response.statusText}`);
        if (response.status !== 429 && response.status < 500) break;
      }
    } catch (error) {
      lastError = error instanceof Error ? error : new Error('Image generation failed.');
    }

    if (attempt < attempts - 1) {
      await new Promise((resolve) => setTimeout(resolve, 400));
    }
  }

  throw lastError ?? new Error('Image generation failed.');
}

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
    userUsage.delete(userId);
    userUsage.set(userId, { count: 1, resetAt: now + 24 * 60 * 60 * 1000 });
    trimOldestEntries(userUsage, MAX_TRACKED_USERS);
  }

  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID?.trim();
  const apiToken = process.env.CLOUDFLARE_API_TOKEN?.trim();
  if (!accountId || !apiToken) {
    throw new Error('Cloudflare image generation is not configured.');
  }

  const image = await requestImageFromProvider(accountId, apiToken, prompt);
  const base64Image = `data:image/png;base64,${image}`;

  promptCache.set(cleanPrompt, base64Image);
  trimOldestEntries(promptCache, MAX_PROMPT_CACHE_ENTRIES);
  return base64Image;
}
