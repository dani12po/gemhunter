/**
 * Market summary stub — returns null until phase 06 implements live data.
 * LiveSnapshot uses this and renders nothing when null is returned.
 */

export interface MarketSummary {
  tokensScanned24h: number;
  topGainerSymbol: string;
  topGainerPercent: number;
  topNarrative: string;
  updatedAt: number; // unix ms
  source: string;
}

/**
 * Fetch market summary from cache/DexScreener.
 * Phase 06 will implement real data fetching.
 * Returns null until implemented.
 */
export async function getMarketSummary(): Promise<MarketSummary | null> {
  return null;
}
