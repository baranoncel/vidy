/** fal's pricing API, throttled for its rate limit. Shared by the pricing scripts. */
export type FalPrice = { endpoint_id: string; unit_price: number; unit: string; currency: string };

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function falKey(): string {
  const key = process.env.FAL_KEY || process.env.FAL_API_KEY;
  if (!key) throw new Error("FAL_KEY is not set");
  return key;
}

/** One slug per request: a batch fails as a whole when any slug in it is unknown. */
export async function fetchFalPrice(slug: string, key: string): Promise<{ price?: FalPrice; status: number }> {
  for (let attempt = 0; attempt < 8; attempt++) {
    const res = await fetch(`https://api.fal.ai/v1/models/pricing?endpoint_id=${encodeURIComponent(slug)}`, {
      headers: { Authorization: `Key ${key}` },
    });
    if (res.status === 429) {
      const retryAfter = Number(res.headers.get("retry-after")) || 2 ** attempt;
      await sleep(Math.min(60, retryAfter) * 1000);
      continue;
    }
    if (!res.ok) return { status: res.status };
    const body = (await res.json()) as { prices: FalPrice[] };
    return { price: body.prices[0], status: res.status };
  }
  return { status: 429 };
}
