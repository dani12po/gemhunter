export { raydiumAdapter } from './raydium';
export type { DexProvider, PoolConfig, DexResult, DexAdapter } from './types';

import { raydiumAdapter } from './raydium';
import type { DexProvider, PoolConfig, DexResult } from './types';
import type { MarketSnapshot, AssetId } from '../chain/types';
import { CHAIN_IDS, assetId } from '../chain/types';

export const DEX_ADAPTERS = {
  raydium: raydiumAdapter,
};

export async function executeCreatePool(
  dex: DexProvider,
  config: PoolConfig
): Promise<DexResult> {
  const adapter = DEX_ADAPTERS[dex as keyof typeof DEX_ADAPTERS];
  if (!adapter) throw new Error(`DEX "${dex}" tidak didukung`);
  if (!adapter.isAvailable(config.network)) {
    throw new Error(`${adapter.label} tidak tersedia di ${config.network}`);
  }
  return adapter.createPool(config);
}

export async function executeAddLiquidity(
  dex: DexProvider,
  config: PoolConfig & { poolId: string }
): Promise<DexResult> {
  const adapter = DEX_ADAPTERS[dex as keyof typeof DEX_ADAPTERS];
  if (!adapter) throw new Error(`DEX "${dex}" tidak didukung`);
  return adapter.addLiquidity(config);
}

export async function executeRemoveLiquidity(
  dex: DexProvider,
  config: PoolConfig & { poolId: string; lpAmount: string }
): Promise<DexResult> {
  const adapter = DEX_ADAPTERS[dex as keyof typeof DEX_ADAPTERS];
  if (!adapter) throw new Error(`DEX "${dex}" tidak didukung`);
  if (!adapter.removeLiquidity) {
    throw new Error(`Fitur hapus likuiditas belum tersedia untuk ${adapter.label}`);
  }
  return adapter.removeLiquidity(config);
}

// ---------------------------------------------------------------------------
// DexScreener normalization utilities (Phase 04)
// ---------------------------------------------------------------------------

export class DataValidationError extends Error {
  constructor(message: string, public readonly field?: string) {
    super(message);
    this.name = 'DataValidationError';
  }
}

/**
 * Normalize a raw DexScreener pair object into a typed MarketSnapshot.
 * Throws DataValidationError with the field name if required data is missing or wrong type.
 */
export function normalizeMarketData(raw: unknown): MarketSnapshot {
  if (raw === null || typeof raw !== 'object') {
    throw new DataValidationError('Expected object', 'root');
  }

  const r = raw as Record<string, any>;

  // pairAddress
  if (!r.pairAddress || typeof r.pairAddress !== 'string') {
    throw new DataValidationError('Missing pairAddress', 'pairAddress');
  }

  // baseToken.address
  if (!r.baseToken || typeof r.baseToken !== 'object') {
    throw new DataValidationError('Missing baseToken.address', 'baseToken.address');
  }
  const baseAddress: string = (r.baseToken as any).address;
  if (!baseAddress || typeof baseAddress !== 'string') {
    throw new DataValidationError('Missing baseToken.address', 'baseToken.address');
  }

  // priceUsd — accept string or number
  if (r.priceUsd == null || (typeof r.priceUsd !== 'string' && typeof r.priceUsd !== 'number')) {
    throw new DataValidationError('Missing or invalid priceUsd', 'priceUsd');
  }

  // liquidity.usd
  if (!r.liquidity || typeof r.liquidity !== 'object') {
    throw new DataValidationError('Missing liquidity.usd', 'liquidity.usd');
  }
  if (typeof (r.liquidity as any).usd !== 'number') {
    throw new DataValidationError('Missing liquidity.usd', 'liquidity.usd');
  }

  // volume.h24
  if (!r.volume || typeof r.volume !== 'object') {
    throw new DataValidationError('Missing volume.h24', 'volume.h24');
  }
  if (typeof (r.volume as any).h24 !== 'number') {
    throw new DataValidationError('Missing volume.h24', 'volume.h24');
  }

  // Determine chain
  const chainId = r.chainId === 'solana' ? CHAIN_IDS.SOLANA_MAINNET : CHAIN_IDS.SOLANA_MAINNET;
  const asset: AssetId = assetId(chainId, baseAddress);

  return {
    asset,
    priceUsd: String(r.priceUsd),
    liquidityUsd: String((r.liquidity as any).usd),
    volume24hUsd: String((r.volume as any).h24),
    marketCapUsd: r.marketCap != null ? String(r.marketCap) : undefined,
    source: 'dexscreener',
    timestamp: Date.now(),
    maxStaleMs: 60_000,
  };
}

/**
 * Fetch market data for multiple token addresses from DexScreener in batches of 3.
 * Respects the provided AbortSignal.
 * On 429, uses exponential backoff (2^attempt * 500ms).
 * Skips addresses that return no pairs or errors.
 */
export async function batchFetchPairs(
  addresses: string[],
  signal: AbortSignal,
): Promise<MarketSnapshot[]> {
  const unique = [...new Set(addresses)];
  const results: MarketSnapshot[] = [];
  const BATCH_SIZE = 3;

  for (let i = 0; i < unique.length; i += BATCH_SIZE) {
    if (signal.aborted) break;

    const batch = unique.slice(i, i + BATCH_SIZE);
    const fetched = await Promise.all(
      batch.map(addr => _fetchOnePair(addr, signal)),
    );

    for (const snapshot of fetched) {
      if (snapshot) results.push(snapshot);
    }
  }

  return results;
}

async function _fetchOnePair(
  address: string,
  signal: AbortSignal,
): Promise<MarketSnapshot | null> {
  const url = `https://api.dexscreener.com/latest/dex/tokens/${encodeURIComponent(address)}`;
  const MAX_RETRIES = 3;

  for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
    if (signal.aborted) return null;

    try {
      const res = await fetch(url, { signal });

      if (res.status === 429) {
        const wait = Math.pow(2, attempt) * 500;
        await new Promise(resolve => setTimeout(resolve, wait));
        continue;
      }

      if (!res.ok) {
        console.error(`batchFetchPairs: HTTP ${res.status} for ${address}`);
        return null;
      }

      const json = await res.json() as any;
      const pairs: any[] = json.pairs ?? [];
      if (pairs.length === 0) return null;

      return normalizeMarketData(pairs[0]);
    } catch (err) {
      if (signal.aborted) return null;
      console.error(`batchFetchPairs: error fetching ${address}:`, err);
      return null;
    }
  }

  return null;
}
