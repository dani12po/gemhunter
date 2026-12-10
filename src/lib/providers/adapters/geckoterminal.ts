/**
 * GeckoTerminal provider adapter — OHLCV candle data for Solana pools.
 *
 * API: https://api.geckoterminal.com/api/v2 (public, no key required)
 * Rate limit: 30 requests/min on the free public tier.
 * Terms: https://www.geckoterminal.com/terms
 *
 * Data licensing: GeckoTerminal is a public API operated by CoinGecko.
 * Usage is subject to CoinGecko/GeckoTerminal Terms of Service.
 * Recorded in docs/DATA_LICENSING_POLICY.md under section 1.5 (GeckoTerminal).
 *
 * Circuit breaker: open after 5 consecutive failures, half-open after 30s.
 * Retry: 1 retry with exponential backoff on 5xx/network; never on 429/4xx.
 */

import { z } from 'zod';
import { makeProvenance } from '../../domain/provenance';
import type { NormalizedCandle, Timeframe } from '../../domain/market';
import type { ProviderResult } from '../../domain/provenance';
import type { ProviderAdapter, ProviderConfig, ProviderHealthStatus } from '../types';

// ---------------------------------------------------------------------------
// Config
// ---------------------------------------------------------------------------

export const GECKOTERMINAL_CONFIG: ProviderConfig = {
  id: 'geckoterminal',
  displayName: 'GeckoTerminal API',
  domains: ['market', 'ohlcv'],
  chainCoverage: ['solana'],
  capabilities: {
    marketData: true,
    tokenMetadata: false,
    pairDiscovery: false,
    onChainRisk: false,
    swapRouting: false,
    portfolioData: false,
    newsData: false,
  },
  pricingClass: 'free-public',
  authType: 'none',
  rateLimit: { requestsPerMinute: 30 },
  timeoutMs: 8_000,
  defaultStaleAfterMs: 60_000,
  licenseClass: 'public',
  docsUrl: 'https://www.geckoterminal.com/dex-api',
  termsUrl: 'https://www.geckoterminal.com/terms',
};

const BASE_URL = 'https://api.geckoterminal.com/api/v2';
const TIMEOUT_MS = 8_000;
const CB_THRESHOLD = 5;
const CB_RESET_MS = 30_000;

// ---------------------------------------------------------------------------
// Circuit breaker (module-level, matches manager.ts pattern)
// ---------------------------------------------------------------------------

let cbFailures = 0;
let cbOpenUntil = 0;

function isCircuitOpen(): boolean {
  if (cbOpenUntil > Date.now()) return true;
  if (cbOpenUntil > 0) {
    // Half-open: reset and allow one attempt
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

/** Exported for testing only. */
export function _resetCircuit(): void {
  cbFailures = 0;
  cbOpenUntil = 0;
}

// ---------------------------------------------------------------------------
// Zod schema for the OHLCV response
// ---------------------------------------------------------------------------

/**
 * GeckoTerminal OHLCV API shape (verified against public docs):
 * GET /api/v2/networks/{network}/pools/{pool_address}/ohlcv/{timeframe}
 *
 * Returns:
 * {
 *   data: {
 *     id: string,
 *     type: "ohlcv_candles",
 *     attributes: {
 *       ohlcv_list: [[timestamp_sec, open, high, low, close, volume], ...]
 *     }
 *   }
 * }
 * Values in the list are numbers (not strings) in the raw API; we coerce to string.
 */

const OhlcvRowSchema = z.tuple([
  z.number(), // timestamp (Unix seconds)
  z.number(), // open
  z.number(), // high
  z.number(), // low
  z.number(), // close
  z.number(), // volume
]);

const GeckoTerminalOhlcvSchema = z.object({
  data: z.object({
    id: z.string(),
    type: z.string(),
    attributes: z.object({
      ohlcv_list: z.array(OhlcvRowSchema),
    }),
  }),
});

// ---------------------------------------------------------------------------
// Timeframe mapping
// ---------------------------------------------------------------------------

const TIMEFRAME_MAP: Record<Timeframe, { segment: string; aggregate: number }> = {
  '1m':  { segment: 'minute', aggregate: 1 },
  '5m':  { segment: 'minute', aggregate: 5 },
  '15m': { segment: 'minute', aggregate: 15 },
  '1h':  { segment: 'hour',   aggregate: 1 },
  '4h':  { segment: 'hour',   aggregate: 4 },
  '1d':  { segment: 'day',    aggregate: 1 },
};

// ---------------------------------------------------------------------------
// Core fetch helper
// ---------------------------------------------------------------------------

async function fetchOhlcvRaw(
  poolAddress: string,
  timeframe: Timeframe,
  limit: number,
  signal?: AbortSignal,
): Promise<unknown> {
  const { segment, aggregate } = TIMEFRAME_MAP[timeframe];
  const url =
    `${BASE_URL}/networks/solana/pools/${poolAddress}/ohlcv/${segment}` +
    `?aggregate=${aggregate}&limit=${Math.min(limit, 1000)}&currency=usd`;

  const res = await fetch(url, {
    headers: { Accept: 'application/json;version=20230302' },
    signal,
  });

  if (res.status === 429) {
    throw Object.assign(new Error('GeckoTerminal rate limit exceeded (429)'), { status: 429 });
  }
  if (res.status >= 400 && res.status < 500) {
    throw Object.assign(new Error(`GeckoTerminal client error ${res.status}`), { status: res.status });
  }
  if (!res.ok) {
    throw Object.assign(new Error(`GeckoTerminal server error ${res.status}`), { status: res.status });
  }

  return res.json() as Promise<unknown>;
}

// ---------------------------------------------------------------------------
// Public function: fetchOHLCV
// ---------------------------------------------------------------------------

export async function fetchOHLCV(
  poolAddress: string,
  timeframe: Timeframe,
  limit: number,
): Promise<ProviderResult<NormalizedCandle[]>> {
  if (isCircuitOpen()) {
    return {
      data: null,
      provenance: [],
      warnings: ['geckoterminal: circuit breaker is open'],
      missingFields: ['candles'],
      status: 'unavailable',
    };
  }

  const fetchedAt = Date.now();
  let lastError: unknown;

  // 1 initial attempt + 1 retry on 5xx/network
  for (let attempt = 0; attempt <= 1; attempt++) {
    const controller = new AbortController();
    const tid = setTimeout(() => controller.abort(), TIMEOUT_MS);

    try {
      const raw = await fetchOhlcvRaw(poolAddress, timeframe, limit, controller.signal);
      clearTimeout(tid);

      const parsed = GeckoTerminalOhlcvSchema.safeParse(raw);
      if (!parsed.success) {
        recordFailure();
        return {
          data: null,
          provenance: [],
          warnings: [`geckoterminal: unexpected response shape — ${parsed.error.message}`],
          missingFields: ['candles'],
          status: 'error',
        };
      }

      const prov = makeProvenance({
        providerId: 'geckoterminal',
        sourceName: 'GeckoTerminal',
        fetchedAt,
        staleAfterMs: GECKOTERMINAL_CONFIG.defaultStaleAfterMs,
        confidence: 'medium',
        licenseClass: 'public',
      });

      const candles: NormalizedCandle[] = parsed.data.data.attributes.ohlcv_list.map((row) => ({
        timestamp: row[0] * 1_000, // seconds → ms
        open: String(row[1]),
        high: String(row[2]),
        low: String(row[3]),
        close: String(row[4]),
        volume: String(row[5]),
        provenance: prov,
      }));

      recordSuccess();
      return {
        data: candles,
        provenance: [prov],
        warnings: [],
        missingFields: [],
        status: 'ok',
      };
    } catch (err) {
      clearTimeout(tid);
      lastError = err;

      // Do not retry on 4xx (including 429)
      const status = (err as { status?: number }).status;
      if (status !== undefined && status >= 400 && status < 500) {
        break;
      }

      if (attempt === 0) {
        // Exponential backoff before retry: ~500ms with ±20% jitter
        await new Promise((r) => setTimeout(r, 500 + Math.random() * 200));
      }
    }
  }

  recordFailure();
  const message = lastError instanceof Error ? lastError.message : String(lastError);
  return {
    data: null,
    provenance: [],
    warnings: [`geckoterminal: fetch failed — ${message}`],
    missingFields: ['candles'],
    status: 'unavailable',
  };
}

// ---------------------------------------------------------------------------
// Adapter object (for use with ProviderManager)
// ---------------------------------------------------------------------------

export interface GeckoTerminalInput {
  poolAddress: string;
  timeframe: Timeframe;
  limit: number;
}

export const geckoTerminalAdapter: ProviderAdapter<GeckoTerminalInput, NormalizedCandle[]> = {
  config: GECKOTERMINAL_CONFIG,

  async healthCheck(): Promise<ProviderHealthStatus> {
    const lastCheckedAt = Date.now();
    // Use a known Solana USDC/SOL pool address for health check
    const result = await fetchOHLCV(
      'HJPjoWUrhoZzkNfRpHuieeFk9WcZWjwy6PBjZ81ngndJ',
      '1h',
      5,
    );
    if (result.status === 'ok') {
      return {
        providerId: 'geckoterminal',
        status: 'healthy',
        lastCheckedAt,
        lastSuccessAt: lastCheckedAt,
        estimatedCostClass: 'free',
      };
    }
    return {
      providerId: 'geckoterminal',
      status: result.status === 'unavailable' ? 'down' : 'degraded',
      lastCheckedAt,
      errorMessage: result.warnings[0],
      estimatedCostClass: 'free',
    };
  },

  async fetch(
    input: GeckoTerminalInput,
    _signal?: AbortSignal,
  ): Promise<ProviderResult<NormalizedCandle[]>> {
    return fetchOHLCV(input.poolAddress, input.timeframe, input.limit);
  },
};
