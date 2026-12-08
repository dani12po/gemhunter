/**
 * GET /api/market/new?mode=latest|boosted|both
 *
 * Returns the latest token list from DexScreener, normalized and scored.
 * Browser-side code MUST call this route — never DexScreener directly (GH-F05).
 *
 * Headers: Cache-Control s-maxage=10 stale-while-revalidate=30
 * Rate-limit: shared with other market routes
 * Response: { data: NormalizedToken[], updatedAt: number, source: string, stale: boolean }
 */

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { fetchLatestProfiles, fetchPairsBatch, normalizePairToToken } from '@/lib/market/dexscreener';
import { hitungSkor, hitungGemScore, deteksiRedFlag } from '@/lib/scoring';
import { checkRateLimit, getClientIp, rateLimitHeaders } from '@/lib/security/rateLimit';
import { RATE_LIMITS } from '@/lib/security/rateLimits';
import { log } from '@/lib/log';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const QuerySchema = z.object({
  mode: z.enum(['latest', 'boosted', 'both']).default('both'),
});

export async function GET(req: NextRequest) {
  // Rate limit
  const ip = getClientIp(req);
  const cfg = RATE_LIMITS['market/new'];
  const rl = checkRateLimit('market/new', ip, cfg.max, cfg.windowMs);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Too many requests' },
      { status: 429, headers: rateLimitHeaders(rl, cfg.max) },
    );
  }

  // Validate query params
  const raw = Object.fromEntries(req.nextUrl.searchParams);
  const parsed = QuerySchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid query params', details: parsed.error.flatten() },
      { status: 400 },
    );
  }
  const { mode } = parsed.data;

  try {
    const profiles = await fetchLatestProfiles(mode);
    if (profiles.length === 0) {
      return NextResponse.json(
        { data: [], updatedAt: Date.now(), source: 'dexscreener', stale: false },
        { headers: { 'Cache-Control': 's-maxage=10, stale-while-revalidate=30' } },
      );
    }

    // Batch fetch pairs for all addresses
    const addresses = profiles.map((p) => p.tokenAddress);
    const pairsMap = await fetchPairsBatch(addresses);

    // Normalize tokens
    const isBoostedMode = mode === 'boosted';
    const tokens = [];
    for (const profile of profiles) {
      const pairs = pairsMap.get(profile.tokenAddress.toLowerCase()) ?? [];
      if (pairs.length === 0) continue;

      // Pick highest-volume pair
      const pair = pairs.sort((a, b) => (b.volume?.h24 ?? 0) - (a.volume?.h24 ?? 0))[0];
      const token = normalizePairToToken(profile, pair, isBoostedMode);

      // Score
      const tokenData = {
        ...token,
        nama: token.name,
        simbol: token.symbol,
        top10HolderPercent: null,
        holders: null,
        skor: 0,
        gemScore: 'NORMAL',
        redFlags: [] as string[],
      };
      tokenData.skor = hitungSkor(tokenData);
      tokenData.gemScore = hitungGemScore(tokenData);
      tokenData.redFlags = deteksiRedFlag(tokenData, null);

      tokens.push(tokenData);
    }

    // Sort: boosted first, then by score desc
    tokens.sort((a, b) => {
      if (a.isBoosted !== b.isBoosted) return a.isBoosted ? -1 : 1;
      return b.skor - a.skor;
    });

    return NextResponse.json(
      { data: tokens, updatedAt: Date.now(), source: 'dexscreener', stale: false },
      { headers: { 'Cache-Control': 's-maxage=10, stale-while-revalidate=30' } },
    );
  } catch (err) {
    log.error('[/api/market/new] fetch failed', err);
    return NextResponse.json(
      { error: 'Failed to fetch market data', data: [], updatedAt: Date.now(), source: 'dexscreener', stale: true },
      { status: 503, headers: { 'Cache-Control': 's-maxage=10, stale-while-revalidate=30' } },
    );
  }
}
