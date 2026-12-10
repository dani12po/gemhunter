/**
 * GET /api/terminal/whales?address=<mint>
 *
 * Recent large transactions touching a token mint, via Solana RPC
 * getSignaturesForAddress + getTransaction (batched, max 6 txs per call,
 * per-mint signature list cached 60 s).
 *
 * HONESTY (P05): this is RPC signature history only — a PARTIAL view.
 * No indexer, no full trade history. Every consumer must display:
 * "RPC signatures only — partial history".
 *
 * Response:
 *   200 { data: { transactions[], partial: true }, updatedAt, source }
 *   400 { error: 'Invalid address' }
 *   429 { error: 'Too many requests' }
 *   503 { error: 'RPC unavailable' }
 */

import { NextRequest, NextResponse } from 'next/server';
import { Connection, PublicKey } from '@solana/web3.js';
import { getServerRpcUrl } from '@/lib/env/server';
import { fetchPairsBatch } from '@/lib/market/dexscreener';
import { checkRateLimit, getClientIp, rateLimitHeaders } from '@/lib/security/rateLimit';
import { log } from '@/lib/log';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const ADDRESS_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}(pump)?$/i;
const SIG_LIMIT = 20;
const TX_LIMIT = 6; // getTransaction calls per request (rate-limit budget)
const MIN_USD = 5_000; // "large" threshold for display flagging

// ── Caches (in-memory, per server instance) ─────────────────────────────────

interface WhaleTx {
  signature: string;
  blockTime: number | null;
  /** 'in' = account balance of this mint increased (buy), 'out' = decreased (sell) */
  direction: 'in' | 'out';
  amountUi: string;
  amountUsd: number | null;
  large: boolean;
  error: boolean;
}

const sigCache = new Map<string, { signatures: string[]; ts: number }>();
const SIG_CACHE_TTL = 60 * 1000;

const txCache = new Map<string, WhaleTx | null>();

export async function GET(req: NextRequest) {
  const ip = getClientIp(req);
  const rl = checkRateLimit('terminal/whales', ip, 30, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Too many requests' },
      { status: 429, headers: rateLimitHeaders(rl, 30) },
    );
  }

  const address = (req.nextUrl.searchParams.get('address') ?? '').trim();
  if (!ADDRESS_RE.test(address)) {
    return NextResponse.json({ error: 'Invalid Solana address' }, { status: 400 });
  }

  const connection = new Connection(getServerRpcUrl(), 'confirmed');

  try {
    const mintPubkey = new PublicKey(address);

    // 1. Signature list (cached 60 s per mint)
    let signatures: string[];
    const cachedSigs = sigCache.get(address);
    if (cachedSigs && Date.now() - cachedSigs.ts < SIG_CACHE_TTL) {
      signatures = cachedSigs.signatures;
    } else {
      const sigs = await connection.getSignaturesForAddress(mintPubkey, { limit: SIG_LIMIT });
      signatures = sigs.map((s) => s.signature);
      sigCache.set(address, { signatures, ts: Date.now() });
      if (sigCache.size > 100) {
        [...sigCache.keys()].slice(0, 50).forEach((k) => sigCache.delete(k));
      }
    }

    if (signatures.length === 0) {
      return NextResponse.json({
        data: { transactions: [], partial: true, note: 'No recent signatures for this mint.' },
        updatedAt: Date.now(),
        source: 'solana-rpc',
      });
    }

    // 2. Token price for USD estimates (best effort)
    let priceUsd: number | null = null;
    try {
      const pairsMap = await fetchPairsBatch([address]);
      const pair = pairsMap.get(address.toLowerCase())?.[0];
      const p = pair?.priceUsd ? parseFloat(pair.priceUsd) : NaN;
      if (Number.isFinite(p) && p > 0) priceUsd = p;
    } catch {
      // price unavailable → USD estimate stays null
    }

    // 3. Fetch transactions (bounded, cached)
    const mintStr = address;
    const transactions: WhaleTx[] = [];

    for (const sig of signatures.slice(0, SIG_LIMIT)) {
      if (transactions.filter((t) => !t.error).length >= TX_LIMIT) break;

      const cachedTx = txCache.get(sig);
      if (cachedTx !== undefined) {
        if (cachedTx && cachedTx.direction !== undefined && 'signature' in cachedTx) {
          // refresh large flag with current price
          const usd =
            priceUsd != null && Number.isFinite(parseFloat(cachedTx.amountUi))
              ? parseFloat(cachedTx.amountUi) * priceUsd
              : null;
          transactions.push({ ...cachedTx, amountUsd: usd, large: usd != null && usd >= MIN_USD });
        }
        continue;
      }

      try {
        const tx = await connection.getTransaction(sig, {
          maxSupportedTransactionVersion: 0,
        });
        if (!tx || !tx.meta) {
          txCache.set(sig, null);
          continue;
        }

        // Largest per-account balance delta of this mint
        const pre = new Map<string, bigint>();
        const post = new Map<string, bigint>();
        for (const bal of tx.meta.preTokenBalances ?? []) {
          if (bal.mint !== mintStr) continue;
          pre.set(bal.accountIndex.toString(), BigInt(bal.uiTokenAmount.amount));
        }
        for (const bal of tx.meta.postTokenBalances ?? []) {
          if (bal.mint !== mintStr) continue;
          post.set(bal.accountIndex.toString(), BigInt(bal.uiTokenAmount.amount));
        }

        let bestDelta = 0n;
        const accounts = new Set([...pre.keys(), ...post.keys()]);
        for (const idx of accounts) {
          const delta = (post.get(idx) ?? 0n) - (pre.get(idx) ?? 0n);
          if (abs(delta) > abs(bestDelta)) {
            bestDelta = delta;
          }
        }

        if (bestDelta === 0n) {
          txCache.set(sig, null);
          continue; // tx didn't move this mint
        }

        const decimals =
          tx.meta.preTokenBalances?.find((b) => b.mint === mintStr)?.uiTokenAmount.decimals ?? 0;
        const scale = 10n ** BigInt(decimals);
        const amountUi = Number(bestDelta / scale);
        const amountUsd =
          priceUsd != null && Number.isFinite(amountUi) ? amountUi * priceUsd : null;

        const entry: WhaleTx = {
          signature: sig,
          blockTime: tx.blockTime ?? null,
          direction: bestDelta > 0n ? 'in' : 'out',
          amountUi: amountUi.toString(),
          amountUsd,
          large: amountUsd != null && amountUsd >= MIN_USD,
          error: tx.meta.err != null,
        };

        txCache.set(sig, entry);
        if (txCache.size > 500) {
          [...txCache.keys()].slice(0, 250).forEach((k) => txCache.delete(k));
        }
        transactions.push(entry);
      } catch {
        txCache.set(sig, null);
      }
    }

    return NextResponse.json({
      data: {
        transactions,
        partial: true,
        note: 'RPC signatures only — partial history. Recent activity within the last ~20 signatures.',
      },
      updatedAt: Date.now(),
      source: 'solana-rpc',
    });
  } catch (err) {
    log.error('[/api/terminal/whales] RPC failed', err);
    return NextResponse.json(
      { error: 'RPC unavailable — whale feed could not be fetched.' },
      { status: 503 },
    );
  }
}

function abs(n: bigint): bigint {
  return n < 0n ? -n : n;
}
