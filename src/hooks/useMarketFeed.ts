/**
 * useMarketFeed — React Query hook for the /api/market/new endpoint.
 *
 * - Polls every 15 s, pauses when tab is hidden (refetchIntervalInBackground: false)
 * - Refetches on window focus
 * - Keeps previous data between refetches (no flicker)
 * - Retries twice with exponential backoff on error
 */

import { useQuery, keepPreviousData } from '@tanstack/react-query';

export type ScanMode = 'latest' | 'boosted' | 'both';

export interface MarketFeedResponse<T = unknown> {
  data: T[];
  updatedAt: number;
  source: string;
  stale: boolean;
}

async function fetchMarketFeed<T>(mode: ScanMode): Promise<MarketFeedResponse<T>> {
  const res = await fetch(`/api/market/new?mode=${encodeURIComponent(mode)}`);
  if (!res.ok) {
    throw new Error(`Market feed error: HTTP ${res.status}`);
  }
  return res.json() as Promise<MarketFeedResponse<T>>;
}

export function useMarketFeed<T = unknown>(mode: ScanMode) {
  return useQuery<MarketFeedResponse<T>, Error>({
    queryKey: ['market-feed', mode],
    queryFn: () => fetchMarketFeed<T>(mode),
    refetchInterval: 15_000,
    refetchIntervalInBackground: false, // pause when tab is hidden
    refetchOnWindowFocus: true,
    placeholderData: keepPreviousData,
    retry: 2,
    retryDelay: (attempt) => Math.min(1000 * 2 ** attempt, 30_000),
  });
}
