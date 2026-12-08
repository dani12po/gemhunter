/**
 * GET /api/market/token/[address]
 *
 * Returns pair data + market data for a specific Solana token address.
 * Address is validated as base58 (32–44 chars, optionally ending in "pump").
 *
 * Response: { token: NormalizedToken, marketData: DexPair, updatedAt: number }
 */

import { NextRequest, NextResponse } from 'next/server';
import { fetchPairsBatch, normalizePairToToken } from '@/lib/market/dexscreener';
import { hitungSkor, hitungGemScore, deteksiRedFlag } from '@/lib/scoring';

// Solana base58 address (32–44 chars, optional pump suffix)
const ADDRESS_RE = /^[1-9A-HJ-NP-Za-km-z]{32,48}(pump)?$/i;

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ address: string }> },
) {
  const { address } = await context.params;

  const resolvedAddress = (address ?? '').trim();

  if (!ADDRESS_RE.test(resolvedAddress)) {
    return NextResponse.json({ error: 'Invalid Solana address' }, { status: 400 });
  }

  try {
    const pairsMap = await fetchPairsBatch([resolvedAddress]);
    const pairs = pairsMap.get(resolvedAddress.toLowerCase()) ?? [];

    if (pairs.length === 0) {
      return NextResponse.json({ error: 'Token not found' }, { status: 404 });
    }

    // Best pair by volume
    const pair = pairs.sort((a, b) => (b.volume?.h24 ?? 0) - (a.volume?.h24 ?? 0))[0];
    const profile = { chainId: 'solana', tokenAddress: resolvedAddress };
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

    return NextResponse.json(
      { token: tokenData, marketData: pair, updatedAt: Date.now() },
      { headers: { 'Cache-Control': 's-maxage=10, stale-while-revalidate=30' } },
    );
  } catch (err) {
    console.error('[/api/market/token]', err);
    return NextResponse.json({ error: 'Failed to fetch token data' }, { status: 503 });
  }
}
