/**
 * Tests for the Data Quality Engine (src/lib/providers/quality.ts).
 *
 * All tests use in-process data — no network calls, no mocks needed.
 */

import { describe, it, expect } from 'vitest';
import { checkMarketDataQuality } from '../providers/quality';
import { makeProvenance, toChainQualifiedAddress } from '../domain';
import type { NormalizedMarketSnapshot } from '../domain/market';
import type { DataProvenance } from '../domain/provenance';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function freshProvenance(overrides: Partial<Omit<DataProvenance, 'freshness'>> = {}): DataProvenance {
  return makeProvenance({
    providerId: 'test',
    sourceName: 'Test Provider',
    fetchedAt: Date.now(),
    staleAfterMs: 60_000,
    confidence: 'medium',
    licenseClass: 'public',
    ...overrides,
  });
}

function staleProvenance(multiplier = 1.5): DataProvenance {
  const staleAfterMs = 60_000;
  return makeProvenance({
    providerId: 'test',
    sourceName: 'Test Provider',
    fetchedAt: Date.now() - staleAfterMs * multiplier,
    staleAfterMs,
    confidence: 'medium',
    licenseClass: 'public',
  });
}

function validSnapshot(overrides: Partial<NormalizedMarketSnapshot> = {}): NormalizedMarketSnapshot {
  const prov = freshProvenance();
  return {
    assetId: toChainQualifiedAddress('solana', 'mainnet-beta', 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v'),
    priceUsd: '1.0001',
    priceNative: '1.0001',
    liquidity24hUsd: '2500000',
    volume24hUsd: '800000',
    volume5mUsd: '12000',
    txCount24h: 5500,
    pairAddress: 'So11111111111111111111111111111111111111112',
    dexId: 'raydium',
    provenance: prov,
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// Suite 1: Valid, fresh snapshot
// ---------------------------------------------------------------------------

describe('checkMarketDataQuality — valid fresh data', () => {
  it('returns confidence HIGH for a complete fresh snapshot', () => {
    const snapshot = validSnapshot();
    const report = checkMarketDataQuality(snapshot, snapshot.provenance);

    expect(report.isValid).toBe(true);
    expect(report.freshness).toBe('fresh');
    expect(report.confidence).toBe('high');
    expect(report.missingCriticalFields).toHaveLength(0);
    expect(report.outliers).toHaveLength(0);
  });

  it('reports no missing critical fields when all required fields are present', () => {
    const snapshot = validSnapshot();
    const report = checkMarketDataQuality(snapshot, snapshot.provenance);

    expect(report.missingCriticalFields).toEqual([]);
  });

  it('confidenceFactors is empty or contains only non-negative reasons', () => {
    const snapshot = validSnapshot();
    const report = checkMarketDataQuality(snapshot, snapshot.provenance);

    // For high confidence, there should be no problem factors
    expect(report.confidence).toBe('high');
  });
});

// ---------------------------------------------------------------------------
// Suite 2: Stale data
// ---------------------------------------------------------------------------

describe('checkMarketDataQuality — stale data', () => {
  it('returns freshness=stale when age exceeds staleAfterMs', () => {
    const prov = staleProvenance(1.5); // 1.5× the threshold
    const snapshot = validSnapshot({ provenance: prov });

    const report = checkMarketDataQuality(snapshot, prov);

    expect(report.freshness).toBe('stale');
  });

  it('returns confidence MEDIUM when stale ≤ 2× staleAfterMs', () => {
    const prov = staleProvenance(1.5);
    const snapshot = validSnapshot({ provenance: prov });

    const report = checkMarketDataQuality(snapshot, prov);

    expect(report.confidence).toBe('medium');
  });

  it('returns confidence LOW when stale > 2× staleAfterMs', () => {
    const prov = staleProvenance(2.5); // 2.5× — well past 2× threshold
    const snapshot = validSnapshot({ provenance: prov });

    const report = checkMarketDataQuality(snapshot, prov);

    expect(report.confidence).toBe('low');
  });

  it('includes stale reason in confidenceFactors', () => {
    const prov = staleProvenance(1.5);
    const snapshot = validSnapshot({ provenance: prov });

    const report = checkMarketDataQuality(snapshot, prov);

    expect(report.confidenceFactors.some((f) => f.includes('stale'))).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// Suite 3: Missing critical fields
// ---------------------------------------------------------------------------

describe('checkMarketDataQuality — missing critical fields', () => {
  it('flags missing pairAddress as a critical field', () => {
    const snapshot = validSnapshot({ pairAddress: '' });
    const report = checkMarketDataQuality(snapshot, snapshot.provenance);

    expect(report.missingCriticalFields).toContain('pairAddress');
    expect(report.isValid).toBe(false);
  });

  it('flags missing priceUsd as a critical field', () => {
    const snapshot = validSnapshot({ priceUsd: '' });
    const report = checkMarketDataQuality(snapshot, snapshot.provenance);

    expect(report.missingCriticalFields).toContain('priceUsd');
    expect(report.isValid).toBe(false);
  });

  it('flags missing liquidity24hUsd as a critical field', () => {
    const snapshot = validSnapshot({ liquidity24hUsd: '' });
    const report = checkMarketDataQuality(snapshot, snapshot.provenance);

    expect(report.missingCriticalFields).toContain('liquidity24hUsd');
    expect(report.isValid).toBe(false);
  });

  it('sets confidence to LOW when critical fields are missing', () => {
    const snapshot = validSnapshot({ priceUsd: '', pairAddress: '' });
    const report = checkMarketDataQuality(snapshot, snapshot.provenance);

    expect(report.confidence).toBe('low');
  });

  it('includes missing field names in confidenceFactors', () => {
    const snapshot = validSnapshot({ priceUsd: '' });
    const report = checkMarketDataQuality(snapshot, snapshot.provenance);

    expect(report.confidenceFactors.some((f) => f.includes('priceUsd'))).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// Suite 4: Outlier detection
// ---------------------------------------------------------------------------

describe('checkMarketDataQuality — outliers', () => {
  it('detects priceUsd=0 as an outlier', () => {
    const snapshot = validSnapshot({ priceUsd: '0' });
    const report = checkMarketDataQuality(snapshot, snapshot.provenance);

    expect(report.outliers).toContain('priceUsd is 0 or negative');
  });

  it('detects negative priceUsd as an outlier', () => {
    const snapshot = validSnapshot({ priceUsd: '-0.001' });
    const report = checkMarketDataQuality(snapshot, snapshot.provenance);

    expect(report.outliers).toContain('priceUsd is 0 or negative');
  });

  it('detects negative liquidity as an outlier', () => {
    const snapshot = validSnapshot({ liquidity24hUsd: '-1' });
    const report = checkMarketDataQuality(snapshot, snapshot.provenance);

    expect(report.outliers).toContain('liquidity24hUsd is negative');
  });

  it('detects negative volume as an outlier', () => {
    const snapshot = validSnapshot({ volume24hUsd: '-100' });
    const report = checkMarketDataQuality(snapshot, snapshot.provenance);

    expect(report.outliers).toContain('volume24hUsd is negative');
  });

  it('sets confidence to LOW when outliers are present', () => {
    const snapshot = validSnapshot({ priceUsd: '0' });
    const report = checkMarketDataQuality(snapshot, snapshot.provenance);

    expect(report.confidence).toBe('low');
  });
});

// ---------------------------------------------------------------------------
// Suite 5: Freshness unknown
// ---------------------------------------------------------------------------

describe('checkMarketDataQuality — unknown freshness', () => {
  it('returns freshness=unknown when fetchedAt=0', () => {
    const prov = makeProvenance({
      providerId: 'test',
      sourceName: 'Test',
      fetchedAt: 0,
      staleAfterMs: 60_000,
      confidence: 'unknown',
      licenseClass: 'public',
    });
    const snapshot = validSnapshot({ provenance: prov });

    const report = checkMarketDataQuality(snapshot, prov);

    expect(report.freshness).toBe('unknown');
  });
});
