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
import { checkRateLimit, getClientIp, rateLimitHeaders } from '@/lib/security/rateLimit';
import { RATE_LIMITS } from '@/lib/security/rateLimits';
import { log } from '@/lib/log';
import { detectAddressNamespace } from '@/lib/chain/detectAddress';
import { isCapabilityAvailable } from '@/lib/chain/capabilityGate';
import { CHAIN_IDS } from '@/lib/chain/types';

// Solana base58 address (32–44 chars, optional pump suffix)
const ADDRESS_RE = /^[1-9A-HJ-NP-Za-km-z]{32,48}(pump)?$/i;

export const runtime = 'nodejs';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ address: string }> },
) {
  const ip = getClientIp(req);
  const cfg = RATE_LIMITS['market/token'];
  const rl = checkRateLimit('market/token', ip, cfg.max, cfg.windowMs);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Too many requests' },
      { status: 429, headers: rateLimitHeaders(rl, cfg.max) },
    );
  }

  const { address } = await context.params;

  const resolvedAddress = (address ?? '').trim();

  // GH-A05: check address namespace before accepting any chain-specific processing
  const namespace = detectAddressNamespace(resolvedAddress);
  if (namespace === 'evm') {
    // Check if EVM token metadata capability is available via the capability gate
    if (!isCapabilityAvailable(CHAIN_IDS.EVM_ETHEREUM, 'getTokenMetadata')) {
      return NextResponse.json(
        {
          error: {
            code: 'CHAIN_NOT_SUPPORTED',
            capability: 'getTokenMetadata',
            message: 'EVM token metadata is not yet fully supported. Please use a Solana address.',
          },
        },
        { status: 422 },
      );
    }
    // EVM is partial — return not supported for this endpoint (Solana-only)
    return NextResponse.json(
      {
        error: {
          code: 'CHAIN_NOT_SUPPORTED',
          capability: 'getTokenMetadata',
          message: 'This endpoint is Solana-only. EVM token lookup is not yet supported here.',
        },
      },
      { status: 422 },
    );
  }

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
    log.error('[/api/market/token] fetch failed', err);
    return NextResponse.json({ error: 'Failed to fetch token data' }, { status: 503 });
  }
}
