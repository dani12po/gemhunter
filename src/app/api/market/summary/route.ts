/**
 * GET /api/market/summary
 *
 * Returns a lightweight market summary:
 * - tokensScanned: unique addresses currently in cache
 * - topGainerSymbol / topGainerPercent: best 1h gainer from latest data
 * - topNarrative: most common narrative category
 * - updatedAt, source, stale
 *
 * Returns null payload if no data available or data is stale > 5 min.
 */

import { NextRequest, NextResponse } from 'next/server';
import { fetchLatestProfiles, fetchPairsBatch } from '@/lib/market/dexscreener';
import { classifyNarrative } from '@/lib/narrative';
import { checkRateLimit, getClientIp, rateLimitHeaders } from '@/lib/security/rateLimit';
import { RATE_LIMITS } from '@/lib/security/rateLimits';
import { log } from '@/lib/log';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const ip = getClientIp(req);
  const cfg = RATE_LIMITS['market/summary'];
  const rl = checkRateLimit('market/summary', ip, cfg.max, cfg.windowMs);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Too many requests' },
      { status: 429, headers: rateLimitHeaders(rl, cfg.max) },
    );
  }

  try {
    const profiles = await fetchLatestProfiles('both');
    if (profiles.length === 0) {
      return NextResponse.json(
        { data: null, updatedAt: Date.now(), source: 'dexscreener', stale: true },
        { headers: { 'Cache-Control': 's-maxage=10, stale-while-revalidate=30' } },
      );
    }

    const addresses = profiles.map((p) => p.tokenAddress);
    const pairsMap = await fetchPairsBatch(addresses);

    let topGainerSymbol = '';
    let topGainerPercent = -Infinity;
    // P05: top loser + aggregate buy/sell ratio for the Market Pulse panel
    let topLoserSymbol = '';
    let topLoserPercent = Infinity;
    let buys24h = 0;
    let sells24h = 0;
    const narrativeCounts: Record<string, number> = {};
    let count = 0;

    for (const profile of profiles) {
      const pairs = pairsMap.get(profile.tokenAddress.toLowerCase()) ?? [];
      if (pairs.length === 0) continue;
      const pair = pairs[0];
      count++;

      const change1h = pair.priceChange?.h1 ?? 0;
      if (change1h > topGainerPercent) {
        topGainerPercent = change1h;
        topGainerSymbol = profile.symbol || pair.baseToken?.symbol || '?';
      }
      if (change1h < topLoserPercent) {
        topLoserPercent = change1h;
        topLoserSymbol = profile.symbol || pair.baseToken?.symbol || '?';
      }

      const t = pair.txns?.h24 ?? null;
      if (t && typeof t.buys === 'number' && typeof t.sells === 'number') {
        buys24h += t.buys;
        sells24h += t.sells;
      }


      const narrative = classifyNarrative({
        name: profile.name || pair.baseToken?.name || '',
        symbol: profile.symbol || pair.baseToken?.symbol || '',
      });
      narrativeCounts[narrative.label] = (narrativeCounts[narrative.label] ?? 0) + 1;
    }

    const topNarrative =
      Object.entries(narrativeCounts).sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'Uncategorized';

    return NextResponse.json(
      {
        data: {
          tokensScanned: count,
          topGainerSymbol,
          topGainerPercent: topGainerPercent === -Infinity ? 0 : topGainerPercent,
          topLoserSymbol,
          topLoserPercent: topLoserPercent === Infinity ? 0 : topLoserPercent,
          buys24h,
          sells24h,
          topNarrative,
          updatedAt: Date.now(),
          source: 'dexscreener',
        },
        updatedAt: Date.now(),
        source: 'dexscreener',
        stale: false,
      },
      { headers: { 'Cache-Control': 's-maxage=10, stale-while-revalidate=30' } },
    );
  } catch (err) {
    log.error('[/api/market/summary] fetch failed', err);
    return NextResponse.json(
      { data: null, updatedAt: Date.now(), source: 'dexscreener', stale: true },
      { status: 503, headers: { 'Cache-Control': 's-maxage=10, stale-while-revalidate=30' } },
    );
  }
}
