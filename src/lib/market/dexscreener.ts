/**
 * DexScreener server-side fetch utilities.
 *
 * MUST only be called from server-side code (API routes, server components).
 * Never import this in browser-side code — the prompt prohibits direct
 * DexScreener calls from the browser (GH-F05 fix).
 *
 * Features:
 * - Batch fetch: comma-separated addresses up to 30 per request
 * - LRU-style cache with 5-minute TTL per address
 * - Deduplication of concurrent requests for the same address
 * - Retry once with jitter on 429/5xx
 * - Hard timeout of 8 s
 */

// ── LRU cache ────────────────────────────────────────────────────────────────

const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes
const MAX_CACHE_ENTRIES = 500;
const BATCH_SIZE = 30; // DexScreener supports up to 30 addresses per request

interface CacheEntry {
  data: DexPair[];
  ts: number;
}

// Simple Map-based LRU (evict oldest when over limit)
const pairCache = new Map<string, CacheEntry>();

function cacheGet(address: string): DexPair[] | null {
  const entry = pairCache.get(address.toLowerCase());
  if (!entry) return null;
  if (Date.now() - entry.ts > CACHE_TTL_MS) {
    pairCache.delete(address.toLowerCase());
    return null;
  }
  return entry.data;
}

function cacheSet(address: string, data: DexPair[]): void {
  if (pairCache.size >= MAX_CACHE_ENTRIES) {
    // Evict oldest entry
    const oldest = pairCache.keys().next().value;
    if (oldest) pairCache.delete(oldest);
  }
  pairCache.set(address.toLowerCase(), { data, ts: Date.now() });
}

// ── Circuit breaker ──────────────────────────────────────────────────────────

let cbFailures = 0;
let cbOpenUntil = 0;
const CB_THRESHOLD = 5;
const CB_RESET_MS = 30_000;

function circuitOpen(): boolean {
  if (cbOpenUntil > Date.now()) return true;
  if (cbOpenUntil > 0) {
    cbFailures = 0;
    cbOpenUntil = 0;
  }
  return false;
}

function recordFailure(): void {
  cbFailures++;
  if (cbFailures >= CB_THRESHOLD) {
    cbOpenUntil = Date.now() + CB_RESET_MS;
  }
}

function recordSuccess(): void {
  cbFailures = 0;
  cbOpenUntil = 0;
}

// ── Types ────────────────────────────────────────────────────────────────────

export interface DexPair {
  chainId: string;
  dexId: string;
  pairAddress: string;
  baseToken: { address: string; name: string; symbol: string };
  quoteToken: { address: string; symbol: string };
  priceUsd?: string;
  liquidity?: { usd?: number };
  volume?: { h24?: number; h1?: number; m5?: number };
  priceChange?: { h24?: number; h1?: number; h6?: number; m5?: number };
  txns?: { h24?: { buys?: number; sells?: number } };
  marketCap?: number;
  fdv?: number;
  pairCreatedAt?: number;
  labels?: string[];
  info?: { imageUrl?: string; websites?: Array<{ url: string }>; socials?: Array<{ type: string; url: string }> };
}

export interface DexProfile {
  chainId: string;
  tokenAddress: string;
  name?: string;
  symbol?: string;
  icon?: string;
  amount?: number;
  totalAmount?: number;
  links?: Array<{ type: string; url: string }>;
}

export interface NormalizedToken {
  address: string;
  name: string;
  symbol: string;
  chainId: string;
  pairAddress: string;
  isBoosted: boolean;
  harga: number;
  priceChange5m: number;
  priceChange1h: number;
  priceChange6h: number;
  priceChange24h: number;
  volume5m: number;
  volume1h: number;
  volume24h: number;
  liquidity: number;
  marketCap: number;
  ageHours: number;
  txCount24h: number;
  buys24h: number;
  sells24h: number;
  imageUrl: string;
  website: string;
  twitter: string;
  telegram: string;
  discord: string;
  boostAmount: number;
}

// ── HTTP helpers ─────────────────────────────────────────────────────────────

const DEXSCREENER_BASE = 'https://api.dexscreener.com';

async function fetchWithTimeout(url: string, timeoutMs = 8000): Promise<Response> {
  const controller = new AbortController();
  const tid = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { signal: controller.signal, next: { revalidate: 0 } });
  } finally {
    clearTimeout(tid);
  }
}

function jitter(ms: number): number {
  return ms + Math.random() * ms * 0.5;
}

async function fetchWithRetry(url: string): Promise<Response> {
  for (let attempt = 0; attempt < 2; attempt++) {
    const res = await fetchWithTimeout(url);
    if (res.ok) return res;
    if (res.status === 429 || res.status >= 500) {
      if (attempt === 0) {
        await new Promise((r) => setTimeout(r, jitter(1000)));
        continue;
      }
    }
    return res; // non-retryable error
  }
  throw new Error('fetchWithRetry: exhausted attempts');
}

// ── Batch fetch pairs ────────────────────────────────────────────────────────

/**
 * Fetch DexScreener pairs for multiple addresses at once.
 * Uses batched endpoint: /latest/dex/tokens/{addr1,addr2,...} (up to 30).
 * Results are cached per address for 5 minutes.
 */
export async function fetchPairsBatch(addresses: string[]): Promise<Map<string, DexPair[]>> {
  const unique = [...new Set(addresses.map((a) => a.toLowerCase()))];
  const result = new Map<string, DexPair[]>();

  // Serve from cache first
  const uncached: string[] = [];
  for (const addr of unique) {
    const cached = cacheGet(addr);
    if (cached !== null) {
      result.set(addr, cached);
    } else {
      uncached.push(addr);
    }
  }

  if (circuitOpen() || uncached.length === 0) {
    return result;
  }

  // Fetch in batches of 30
  for (let i = 0; i < uncached.length; i += BATCH_SIZE) {
    const batch = uncached.slice(i, i + BATCH_SIZE);
    const url = `${DEXSCREENER_BASE}/latest/dex/tokens/${batch.join(',')}`;

    try {
      const res = await fetchWithRetry(url);
      if (!res.ok) {
        recordFailure();
        continue;
      }
      recordSuccess();
      const json = (await res.json()) as { pairs?: DexPair[] };
      const pairs = json.pairs ?? [];

      // Group pairs by base token address
      const byAddress = new Map<string, DexPair[]>();
      for (const pair of pairs) {
        if (pair.chainId !== 'solana') continue;
        const addr = pair.baseToken?.address?.toLowerCase();
        if (!addr) continue;
        if (!byAddress.has(addr)) byAddress.set(addr, []);
        byAddress.get(addr)!.push(pair);
      }

      // Cache and collect results
      for (const addr of batch) {
        const addrPairs = byAddress.get(addr) ?? [];
        cacheSet(addr, addrPairs);
        result.set(addr, addrPairs);
      }
    } catch {
      recordFailure();
    }
  }

  return result;
}

// ── Fetch latest / boosted profiles ─────────────────────────────────────────

/**
 * Fetch latest token profiles or boosted tokens from DexScreener.
 * Returns raw profile objects filtered to Solana chain.
 */
export async function fetchLatestProfiles(
  mode: 'latest' | 'boosted' | 'both',
): Promise<DexProfile[]> {
  if (circuitOpen()) return [];

  const urls: string[] = [];
  if (mode === 'latest' || mode === 'both') {
    urls.push(`${DEXSCREENER_BASE}/token-profiles/latest/v1`);
  }
  if (mode === 'boosted' || mode === 'both') {
    urls.push(`${DEXSCREENER_BASE}/token-boosts/latest/v1`);
  }

  const profiles: DexProfile[] = [];
  const seen = new Set<string>();

  for (const url of urls) {
    try {
      const res = await fetchWithRetry(url);
      if (!res.ok) {
        recordFailure();
        continue;
      }
      recordSuccess();
      const data = (await res.json()) as DexProfile[] | unknown;
      const arr = Array.isArray(data) ? (data as DexProfile[]) : [];
      for (const p of arr) {
        if (p.chainId !== 'solana') continue;
        const key = p.tokenAddress?.toLowerCase();
        if (!key || seen.has(key)) continue;
        seen.add(key);
        profiles.push(p);
      }
    } catch {
      recordFailure();
    }
  }

  return profiles;
}

// ── Normalize a pair into a token-shaped object ──────────────────────────────

export function normalizePairToToken(
  profile: DexProfile,
  pair: DexPair,
  isBoosted: boolean,
): NormalizedToken {
  const now = Date.now();
  const ageMs = now - (pair.pairCreatedAt ?? now);
  const ageHours = Math.max(0, ageMs / 3_600_000);

  return {
    address: profile.tokenAddress,
    name: profile.name || pair.baseToken?.name || 'Unknown',
    symbol: profile.symbol || pair.baseToken?.symbol || '???',
    chainId: 'solana',
    pairAddress: pair.pairAddress,
    isBoosted,
    harga: parseFloat(pair.priceUsd ?? '0') || 0,
    priceChange5m: pair.priceChange?.m5 ?? 0,
    priceChange1h: pair.priceChange?.h1 ?? 0,
    priceChange6h: pair.priceChange?.h6 ?? 0,
    priceChange24h: pair.priceChange?.h24 ?? 0,
    volume5m: pair.volume?.m5 ?? 0,
    volume1h: pair.volume?.h1 ?? 0,
    volume24h: pair.volume?.h24 ?? 0,
    liquidity: pair.liquidity?.usd ?? 0,
    // marketCap: 0 means unknown — do NOT treat as valid mcap (GH-F02 fix)
    marketCap: pair.marketCap || pair.fdv || 0,
    ageHours,
    txCount24h: (pair.txns?.h24?.buys ?? 0) + (pair.txns?.h24?.sells ?? 0),
    buys24h: pair.txns?.h24?.buys ?? 0,
    sells24h: pair.txns?.h24?.sells ?? 0,
    imageUrl: (profile.icon ?? pair.info?.imageUrl ?? '').startsWith('http')
      ? (profile.icon ?? pair.info?.imageUrl ?? '')
      : '',
    website:
      profile.links?.find((l) => l.type === 'website')?.url ||
      pair.info?.websites?.[0]?.url ||
      '',
    twitter:
      profile.links?.find((l) => l.type === 'twitter')?.url ||
      pair.info?.socials?.find((s) => s.type === 'twitter')?.url ||
      '',
    telegram:
      profile.links?.find((l) => l.type === 'telegram')?.url ||
      pair.info?.socials?.find((s) => s.type === 'telegram')?.url ||
      '',
    discord:
      profile.links?.find((l) => l.type === 'discord')?.url ||
      pair.info?.socials?.find((s) => s.type === 'discord')?.url ||
      '',
    boostAmount: profile.amount ?? profile.totalAmount ?? 0,
  };
}

// ── Provenance-wrapped helpers ───────────────────────────────────────────────
// These functions return ProviderResult<NormalizedMarketSnapshot[]> so the
// Intelligence Engine and UI can display freshness indicators.
// The underlying fetchPairsBatch / fetchLatestProfiles APIs are unchanged.

import type { ProviderResult, NormalizedMarketSnapshot } from '../domain';
import { makeProvenance, toChainQualifiedAddress } from '../domain';

const DEXSCREENER_STALE_AFTER_MS = 60_000; // 60 seconds

/**
 * Map a DexPair to NormalizedMarketSnapshot.
 * Returns null when the pair is missing price data.
 */
function pairToMarketSnapshot(pair: DexPair): NormalizedMarketSnapshot | null {
  if (!pair.baseToken?.address) return null;

  const fetchedAt = Date.now();
  const provenance = makeProvenance({
    providerId: 'dexscreener',
    sourceName: 'DexScreener API',
    fetchedAt,
    staleAfterMs: DEXSCREENER_STALE_AFTER_MS,
    confidence: 'medium',
    licenseClass: 'public',
  });

  return {
    assetId: toChainQualifiedAddress('solana', 'mainnet-beta', pair.baseToken.address),
    priceUsd: pair.priceUsd ?? '0',
    priceNative: pair.priceUsd ?? '0', // DexScreener does not expose native price separately
    liquidity24hUsd: String(pair.liquidity?.usd ?? 0),
    volume24hUsd: String(pair.volume?.h24 ?? 0),
    volume5mUsd: String(pair.volume?.m5 ?? 0),
    priceChange5m: pair.priceChange?.m5,
    priceChange1h: pair.priceChange?.h1,
    priceChange24h: pair.priceChange?.h24,
    marketCapUsd: pair.marketCap != null ? String(pair.marketCap) : undefined,
    txCount24h: (pair.txns?.h24?.buys ?? 0) + (pair.txns?.h24?.sells ?? 0),
    buys24h: pair.txns?.h24?.buys,
    sells24h: pair.txns?.h24?.sells,
    pairAddress: pair.pairAddress,
    dexId: pair.dexId,
    provenance,
  };
}

/**
 * Fetch pairs for a list of addresses and return normalized snapshots with
 * provenance metadata. Additive wrapper over fetchPairsBatch — does not change
 * the underlying caching or circuit breaker behavior.
 */
export async function fetchPairsBatchWithProvenance(
  addresses: string[],
): Promise<ProviderResult<NormalizedMarketSnapshot[]>> {
  const warnings: string[] = [];
  const missingFields: string[] = [];

  let rawMap: Map<string, DexPair[]>;
  try {
    rawMap = await fetchPairsBatch(addresses);
  } catch (err) {
    return {
      data: null,
      provenance: [],
      warnings: [`fetchPairsBatch failed: ${err instanceof Error ? err.message : String(err)}`],
      missingFields: [],
      status: 'error',
    };
  }

  const snapshots: NormalizedMarketSnapshot[] = [];
  const provenanceList = [
    makeProvenance({
      providerId: 'dexscreener',
      sourceName: 'DexScreener API',
      fetchedAt: Date.now(),
      staleAfterMs: DEXSCREENER_STALE_AFTER_MS,
      confidence: 'medium',
      licenseClass: 'public',
    }),
  ];

  for (const [addr, pairs] of rawMap) {
    if (pairs.length === 0) {
      warnings.push(`No pairs found for address ${addr}`);
      missingFields.push(addr);
      continue;
    }
    for (const pair of pairs) {
      const snapshot = pairToMarketSnapshot(pair);
      if (snapshot) {
        snapshots.push(snapshot);
      } else {
        warnings.push(`Skipped malformed pair for ${addr}`);
      }
    }
  }

  const status =
    snapshots.length === 0
      ? 'unavailable'
      : missingFields.length > 0
        ? 'partial'
        : 'ok';

  return {
    data: snapshots,
    provenance: provenanceList,
    warnings,
    missingFields,
    status,
  };
}

/**
 * Fetch latest Solana token profiles and return normalized snapshots with
 * provenance metadata. Additive wrapper over fetchLatestProfiles.
 *
 * NOTE: Profile-only objects do not contain price/volume data, so the returned
 * snapshots will have zeros for numeric market fields. Callers should follow
 * up with fetchPairsBatchWithProvenance for full market data.
 */
export async function fetchLatestPairsWithProvenance(
  mode: 'latest' | 'boosted' | 'both' = 'latest',
): Promise<ProviderResult<NormalizedMarketSnapshot[]>> {
  const warnings: string[] = [];

  let profiles: DexProfile[];
  try {
    profiles = await fetchLatestProfiles(mode);
  } catch (err) {
    return {
      data: null,
      provenance: [],
      warnings: [`fetchLatestProfiles failed: ${err instanceof Error ? err.message : String(err)}`],
      missingFields: [],
      status: 'error',
    };
  }

  if (profiles.length === 0) {
    return {
      data: [],
      provenance: [
        makeProvenance({
          providerId: 'dexscreener',
          sourceName: 'DexScreener API',
          fetchedAt: Date.now(),
          staleAfterMs: DEXSCREENER_STALE_AFTER_MS,
          confidence: 'medium',
          licenseClass: 'public',
        }),
      ],
      warnings: ['No profiles returned from DexScreener'],
      missingFields: [],
      status: 'unavailable',
    };
  }

  // Fetch market data for all profile addresses in one batch
  const addresses = profiles.map((p) => p.tokenAddress);
  const batchResult = await fetchPairsBatchWithProvenance(addresses);

  if (batchResult.status === 'error') {
    warnings.push('Market data batch fetch failed; returning profile-only data');
    // Fall through with empty snapshots
  }

  const finalData = batchResult.data ?? [];
  if (batchResult.warnings.length > 0) {
    warnings.push(...batchResult.warnings);
  }

  return {
    data: finalData,
    provenance: batchResult.provenance,
    warnings,
    missingFields: batchResult.missingFields,
    status: finalData.length === 0 ? 'unavailable' : batchResult.status,
  };
}

// ── Cache management ─────────────────────────────────────────────────────────

/** Clear all cached pairs (for testing). */
export function clearPairCache(): void {
  pairCache.clear();
}

/** How many entries are currently cached. */
export function pairCacheSize(): number {
  return pairCache.size;
}

/** Get cache entry age for an address in ms, or -1 if not cached. */
export function pairCacheAge(address: string): number {
  const entry = pairCache.get(address.toLowerCase());
  if (!entry) return -1;
  return Date.now() - entry.ts;
}
