/**
 * GET /api/market/tokens?addresses=a,b,c
 *
 * Batch token pair data for the terminal Watchlist panel (P05).
 * Max 25 addresses per call; addresses are validated as base58.
 *
 * Response: { data: TokenData[], updatedAt, source }
 */

import { NextRequest, NextResponse } from 'next/server';
import { fetchPairsBatch, normalizePairToToken } from '@/lib/market/dexscreener';
import { hitungSkor, hitungGemScore, deteksiRedFlag } from '@/lib/scoring';
import { checkRateLimit, getClientIp, rateLimitHeaders } from '@/lib/security/rateLimit';
import { RATE_LIMITS } from '@/lib/security/rateLimits';
import { log } from '@/lib/log';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const ADDRESS_RE = /^[1-9A-HJ-NP-Za-km-z]{32,48}(pump)?$/i;
const MAX_ADDRESSES = 25;

export async function GET(req: NextRequest) {
  const ip = getClientIp(req);
  const cfg = RATE_LIMITS['market/token'];
  const rl = checkRateLimit('market/token', ip, cfg.max, cfg.windowMs);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Too many requests' },
      { status: 429, headers: rateLimitHeaders(rl, cfg.max) },
    );
  }

  const raw = req.nextUrl.searchParams.get('addresses') ?? '';
  const addresses = raw
    .split(',')
    .map((a) => a.trim())
    .filter((a) => a.length > 0 && ADDRESS_RE.test(a))
    .slice(0, MAX_ADDRESSES);

  if (addresses.length === 0) {
    return NextResponse.json({ data: [], updatedAt: Date.now(), source: 'dexscreener' });
  }

  try {
    const pairsMap = await fetchPairsBatch(addresses);
    const tokens = [];
    for (const address of addresses) {
      const pair = (pairsMap.get(address.toLowerCase()) ?? [])
        .sort((a, b) => (b.volume?.h24 ?? 0) - (a.volume?.h24 ?? 0))[0];
      if (!pair) continue;
      const profile = { chainId: 'solana', tokenAddress: address };
      const token = normalizePairToToken(profile, pair, false);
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

    return NextResponse.json(
      { data: tokens, updatedAt: Date.now(), source: 'dexscreener' },
      { headers: { 'Cache-Control': 's-maxage=10, stale-while-revalidate=30' } },
    );
  } catch (err) {
    log.error('[/api/market/tokens] batch fetch failed', err);
    return NextResponse.json(
      { error: 'Failed to fetch token data' },
      { status: 503 },
    );
  }
}
