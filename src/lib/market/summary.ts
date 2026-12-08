/**
 * Market summary — calls /api/market/summary and caches for 5 minutes.
 * Returns null if no data or data is stale > 5 minutes.
 */

export interface MarketSummary {
  tokensScanned: number;
  /** @deprecated use tokensScanned */
  tokensScanned24h?: number;
  topGainerSymbol: string;
  topGainerPercent: number;
  topNarrative: string;
  updatedAt: number; // unix ms
  source: string;
}

let _cached: { summary: MarketSummary; fetchedAt: number } | null = null;
const STALE_THRESHOLD = 5 * 60 * 1000; // 5 min

/**
 * Fetch market summary.
 * - Server-side: calls the route handler directly (or via fetch when needed).
 * - Returns null if data is unavailable or stale > 5 min.
 */
export async function getMarketSummary(): Promise<MarketSummary | null> {
  // Return cache if still fresh
  if (_cached && Date.now() - _cached.fetchedAt < STALE_THRESHOLD) {
    return _cached.summary;
  }

  try {
    // On the server we can call the route logic directly;
    // in a browser/edge context we fetch the route.
    const baseUrl =
      typeof window !== 'undefined'
        ? ''
        : process.env.VERCEL_URL
          ? `https://${process.env.VERCEL_URL}`
          : 'http://localhost:3000';

    const res = await fetch(`${baseUrl}/api/market/summary`, {
      next: { revalidate: 10 },
    });
    if (!res.ok) return null;

    const json = (await res.json()) as {
      data: MarketSummary | null;
      stale?: boolean;
    };

    if (!json.data || json.stale) return null;

    // Reject stale payload (updatedAt > 5 min old)
    if (Date.now() - (json.data.updatedAt ?? 0) > STALE_THRESHOLD) return null;

    _cached = { summary: json.data, fetchedAt: Date.now() };
    return json.data;
  } catch {
    return null;
  }
}
