/**
 * GET /api/terminal/holders/[address]
 *
 * Top largest token accounts (Solana RPC getTokenLargestAccounts).
 *
 * HONESTY (prompt P05): the RPC returns only the ~20 largest accounts —
 * this is NOT a full holder list and must be labelled as partial everywhere.
 * All share math is BigInt basis points — no floating-point drift.
 *
 * Response:
 *   200 { data: { supply, accounts[], top10ShareBps, top10SharePercent, partial, hints[] }, updatedAt, source }
 *   400 { error: 'Invalid address' }
 *   429 { error: 'Too many requests' }
 *   503 { error: 'RPC unavailable' }
 */

import { NextRequest, NextResponse } from 'next/server';
import { Connection, PublicKey } from '@solana/web3.js';
import { getMint } from '@solana/spl-token';
import { getServerRpcUrl } from '@/lib/env/server';
import { computeConcentration, bpsToPercentString } from '@/lib/terminal/holders';
import { checkRateLimit, getClientIp, rateLimitHeaders } from '@/lib/security/rateLimit';
import { log } from '@/lib/log';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const ADDRESS_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}(pump)?$/i;

// ── In-memory cache: 5 min per mint (holder sets move slowly) ───────────────

interface HoldersCacheEntry {
  payload: unknown;
  ts: number;
}
const holdersCache = new Map<string, HoldersCacheEntry>();
const CACHE_TTL = 5 * 60 * 1000;

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ address: string }> },
) {
  const ip = getClientIp(req);
  const rl = checkRateLimit('terminal/holders', ip, 30, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Too many requests' },
      { status: 429, headers: rateLimitHeaders(rl, 30) },
    );
  }

  const { address } = await context.params;
  const resolved = (address ?? '').trim();
  if (!ADDRESS_RE.test(resolved)) {
    return NextResponse.json({ error: 'Invalid Solana address' }, { status: 400 });
  }

  const cached = holdersCache.get(resolved);
  if (cached && Date.now() - cached.ts < CACHE_TTL) {
    return NextResponse.json(
      { ...(cached.payload as object), cached: true },
      { headers: { 'Cache-Control': 's-maxage=30, stale-while-revalidate=60' } },
    );
  }

  const connection = new Connection(getServerRpcUrl(), 'confirmed');

  try {
    const mintPubkey = new PublicKey(resolved);
    const [mintInfo, largest] = await Promise.all([
      getMint(connection, mintPubkey),
      connection.getTokenLargestAccounts(mintPubkey),
    ]);

    const supplyRaw = mintInfo.supply.toString(); // raw (not decimal-adjusted)
    const decimals = mintInfo.decimals;

    const scale = 10n ** BigInt(decimals);
    // computeConcentration works on same-unit integers (raw units).
    const concentration = computeConcentration(
      largest.value.slice(0, 20).map((acc) => ({
        address: acc.address.toBase58(),
        amount: acc.amount,
      })),
      supplyRaw,
    );

    const displayAccounts = concentration.accounts.map((acc) => {
      const uiAmount =
        decimals > 0 ? (BigInt(acc.amount) / scale).toString() : acc.amount;
      return {
        address: acc.address,
        amountUi: uiAmount,
        shareBps: acc.shareBps.toString(),
        sharePercent: bpsToPercentString(acc.shareBps),
      };
    });

    const payload = {
      data: {
        supply: (BigInt(supplyRaw) / scale).toString(),
        decimals,
        accounts: displayAccounts,
        top10ShareBps: concentration.top10ShareBps.toString(),
        top10SharePercent: concentration.top10SharePercent,
        partial: true,
        hints: [
          'Top largest accounts only — not a full holder list',
          'Pool, vault, and program accounts may be included and cannot always be separated',
          'Cluster labels are heuristic hints, not verified identities',
        ],
      },
      updatedAt: Date.now(),
      source: 'solana-rpc',
    };

    holdersCache.set(resolved, { payload, ts: Date.now() });
    if (holdersCache.size > 50) {
      // simple LRU-ish trim: drop the oldest entries
      const keys = [...holdersCache.keys()].slice(0, 25);
      keys.forEach((k) => holdersCache.delete(k));
    }

    return NextResponse.json(payload, {
      headers: { 'Cache-Control': 's-maxage=30, stale-while-revalidate=60' },
    });
  } catch (err) {
    log.error('[/api/terminal/holders] RPC failed', err);
    return NextResponse.json(
      { error: 'RPC unavailable — holder data could not be fetched.' },
      { status: 503 },
    );
  }
}
