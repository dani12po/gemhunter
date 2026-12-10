/**
 * Jupiter Price API v2 — secondary price cross-check adapter.
 *
 * Fetches current price from Jupiter and compares it against a reference price
 * (e.g. from DexScreener). If the divergence exceeds JUPITER_PRICE_DIVERGENCE_PCT
 * (default 5%), a warning is added to the provenance.
 *
 * This adapter is a cross-check only — never used as the primary price source.
 * Terms: https://station.jup.ag/docs
 */

import { z } from 'zod';
import { makeProvenance } from '../../domain/provenance';
import type { ProviderResult, DataProvenance } from '../../domain/provenance';

const BASE_URL = 'https://api.jup.ag/price/v2';
const TIMEOUT_MS = 5_000;

/** Default divergence threshold as a percentage (5%). */
const DEFAULT_DIVERGENCE_PCT =
  typeof process !== 'undefined' && process.env.JUPITER_PRICE_DIVERGENCE_PCT
    ? parseFloat(process.env.JUPITER_PRICE_DIVERGENCE_PCT)
    : 5;

// ---------------------------------------------------------------------------
// Zod schema
// ---------------------------------------------------------------------------

const JupiterPriceSchema = z.object({
  data: z.record(
    z.string(),
    z.object({
      id: z.string(),
      type: z.string(),
      price: z.string(),
    }).nullable(),
  ),
  timeTaken: z.number().optional(),
});

// ---------------------------------------------------------------------------
// Public function
// ---------------------------------------------------------------------------

export interface JupiterPriceResult {
  priceUsd: string;
  provenance: DataProvenance;
  divergenceWarning?: string;
}

/**
 * Fetch current price for a token mint from Jupiter Price API v2.
 * If referencePrice is provided, compares and adds a warning on divergence.
 */
export async function fetchJupiterPrice(
  mintAddress: string,
  referencePrice?: string,
): Promise<ProviderResult<JupiterPriceResult>> {
  const fetchedAt = Date.now();
  const controller = new AbortController();
  const tid = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const url = `${BASE_URL}?ids=${mintAddress}`;
    const res = await fetch(url, {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    clearTimeout(tid);

    if (!res.ok) {
      return {
        data: null,
        provenance: [],
        warnings: [`jupiterPrice: HTTP ${res.status}`],
        missingFields: ['price'],
        status: 'unavailable',
      };
    }

    const raw = await res.json() as unknown;
    const parsed = JupiterPriceSchema.safeParse(raw);
    if (!parsed.success) {
      return {
        data: null,
        provenance: [],
        warnings: [`jupiterPrice: unexpected response — ${parsed.error.message}`],
        missingFields: ['price'],
        status: 'error',
      };
    }

    const entry = parsed.data.data[mintAddress];
    if (!entry) {
      return {
        data: null,
        provenance: [],
        warnings: [`jupiterPrice: no price found for ${mintAddress}`],
        missingFields: ['price'],
        status: 'unavailable',
      };
    }

    const prov = makeProvenance({
      providerId: 'jupiter',
      sourceName: 'Jupiter Price API',
      fetchedAt,
      staleAfterMs: 30_000,
      confidence: 'medium',
      licenseClass: 'public',
    });

    const warnings: string[] = [];
    let divergenceWarning: string | undefined;

    if (referencePrice) {
      const jupPrice = parseFloat(entry.price);
      const refPrice = parseFloat(referencePrice);
      if (refPrice > 0 && Number.isFinite(jupPrice)) {
        const divergencePct = Math.abs((jupPrice - refPrice) / refPrice) * 100;
        if (divergencePct > DEFAULT_DIVERGENCE_PCT) {
          divergenceWarning =
            `Price divergence: Jupiter ${entry.price} vs reference ${referencePrice} ` +
            `(${divergencePct.toFixed(1)}% — threshold ${DEFAULT_DIVERGENCE_PCT}%)`;
          warnings.push(divergenceWarning);
        }
      }
    }

    return {
      data: {
        priceUsd: entry.price,
        provenance: prov,
        divergenceWarning,
      },
      provenance: [prov],
      warnings,
      missingFields: [],
      status: 'ok',
    };
  } catch (err) {
    clearTimeout(tid);
    const message = err instanceof Error ? err.message : String(err);
    return {
      data: null,
      provenance: [],
      warnings: [`jupiterPrice: fetch failed — ${message}`],
      missingFields: ['price'],
      status: 'unavailable',
    };
  }
}
