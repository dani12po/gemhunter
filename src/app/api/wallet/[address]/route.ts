/**
 * GET /api/wallet/[address]
 *
 * Returns native SOL balance and SPL token balances for a Solana wallet.
 * Only Solana addresses (base58, 32–44 chars) are accepted.
 *
 * Response:
 *   200 { nativeBalance, tokenBalances, provenance, chain }
 *   400 { error: 'Invalid address' }
 *   422 { error: { code: 'CHAIN_NOT_SUPPORTED', message } }
 *   429 { error: 'Too many requests' }
 *   503 { error: 'Failed to fetch wallet data' }
 */

import { NextRequest, NextResponse } from 'next/server';
import { detectAddressNamespace } from '@/lib/chain/detectAddress';
import { SolanaAdapter } from '@/lib/chain/solana';
import { checkRateLimit, getClientIp, rateLimitHeaders } from '@/lib/security/rateLimit';
import { log } from '@/lib/log';
import { makeProvenance } from '@/lib/domain/provenance';

export const runtime = 'nodejs';

// 20 req/min per IP as specified
const RATE_LIMIT_MAX = 20;
const RATE_LIMIT_WINDOW_MS = 60_000;

const SOLANA_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ address: string }> },
) {
  const ip = getClientIp(req);
  const rl = checkRateLimit('wallet/address', ip, RATE_LIMIT_MAX, RATE_LIMIT_WINDOW_MS);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Too many requests' },
      { status: 429, headers: rateLimitHeaders(rl, RATE_LIMIT_MAX) },
    );
  }

  const { address } = await context.params;
  const resolvedAddress = (address ?? '').trim();

  // ── Address namespace check ──────────────────────────────────────────────
  const namespace = detectAddressNamespace(resolvedAddress);

  if (namespace === 'evm') {
    return NextResponse.json(
      {
        error: {
          code: 'CHAIN_NOT_SUPPORTED',
          message: 'Only Solana wallets are supported. EVM wallet lookup is not yet available.',
        },
      },
      { status: 422 },
    );
  }

  if (namespace === 'unknown' || !SOLANA_RE.test(resolvedAddress)) {
    return NextResponse.json(
      { error: 'Invalid address. Expected a Solana base58 address (32–44 characters).' },
      { status: 400 },
    );
  }

  // ── Fetch wallet data ────────────────────────────────────────────────────
  const adapter = new SolanaAdapter('mainnet-beta');
  const fetchedAt = Date.now();

  try {
    const [nativeBalanceRaw, tokenBalances] = await Promise.all([
      adapter.getNativeBalance(resolvedAddress),
      adapter.getTokenBalances(resolvedAddress),
    ]);

    // Convert lamports to SOL (1 SOL = 1e9 lamports)
    const lamports = parseInt(nativeBalanceRaw, 10);
    const solBalance = Number.isFinite(lamports) ? lamports / 1_000_000_000 : 0;

    const provenance = makeProvenance({
      providerId: 'solana-rpc',
      sourceName: 'Solana RPC (mainnet-beta)',
      fetchedAt,
      staleAfterMs: 60_000,
      confidence: 'high',
      licenseClass: 'public',
    });

    return NextResponse.json(
      {
        nativeBalance: {
          lamports: nativeBalanceRaw,
          sol: solBalance.toString(),
        },
        tokenBalances: tokenBalances.map((tb) => ({
          mint: tb.asset.address,
          amountRaw: tb.amountRaw,
          decimals: tb.decimals,
          // Human-readable amount: amountRaw / 10^decimals
          amount: (parseInt(tb.amountRaw, 10) / Math.pow(10, tb.decimals)).toString(),
        })),
        provenance,
        chain: 'solana',
        address: resolvedAddress,
      },
      {
        headers: {
          'Cache-Control': 's-maxage=10, stale-while-revalidate=20',
        },
      },
    );
  } catch (err) {
    log.error('[/api/wallet] fetch failed', err);
    return NextResponse.json(
      { error: 'Failed to fetch wallet data. The RPC endpoint may be unavailable.' },
      { status: 503 },
    );
  }
}
