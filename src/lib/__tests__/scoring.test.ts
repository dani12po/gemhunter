import { describe, it, expect } from 'vitest';
import { calculateOpportunityScore, calculateRiskScore, hitungSkor, hitungGemScore } from '../scoring';
import type { TokenData } from '../types';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeToken(overrides: Partial<TokenData> = {}): TokenData {
  return {
    nama: 'Test Token',
    simbol: 'TEST',
    address: 'So11111111111111111111111111111111111111112',
    chainId: 'solana',
    pairAddress: 'pair123',
    isBoosted: false,
    harga: 1,
    priceChange5m: 0,
    priceChange1h: 0,
    priceChange6h: 0,
    priceChange24h: 0,
    volume5m: 0,
    volume1h: 0,
    volume24h: 0,
    liquidity: 0,
    marketCap: 0,
    ageHours: 24,
    txCount24h: 0,
    buys24h: 0,
    sells24h: 0,
    holders: null,
    website: '',
    twitter: '',
    telegram: '',
    discord: '',
    top10HolderPercent: null,
    imageUrl: '',
    boostAmount: 0,
    skor: 0,
    gemScore: 'NORMAL',
    redFlags: [],
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// calculateOpportunityScore
// ---------------------------------------------------------------------------

describe('calculateOpportunityScore', () => {
  it('high liquidity/volume/buy-pressure gem → score >= 70, confidence high, missingData empty', () => {
    const token = makeToken({
      liquidity: 60_000,
      volume24h: 180_000, // ratio = 3
      priceChange5m: 20,
      priceChange1h: 40,
      priceChange6h: 15,
      priceChange24h: 10,
      ageHours: 0.5, // < 1h → 15 pts
      txCount24h: 500,
      buys24h: 380, // 76% → 15 pts
    });

    const result = calculateOpportunityScore(token);
    expect(result.score).toBeGreaterThanOrEqual(70);
    expect(result.confidence).toBe('high');
    expect(result.missingData).toHaveLength(0);
  });

  it('zero liquidity token → score = 0, missingData includes volumeQuality', () => {
    const token = makeToken({
      liquidity: 0,
      volume24h: 0,
      txCount24h: 0,
    });

    const result = calculateOpportunityScore(token);
    expect(result.score).toBe(0);
    expect(result.missingData).toContain('volumeQuality');
  });

  it('old stale token → score < 30', () => {
    const token = makeToken({
      liquidity: 500,
      volume24h: 100,
      ageHours: 48,
      txCount24h: 10,
      buys24h: 5,
      priceChange1h: 1,
    });

    const result = calculateOpportunityScore(token);
    expect(result.score).toBeLessThan(30);
  });

  it('zero txCount24h → missingData includes buyPressure', () => {
    const token = makeToken({
      liquidity: 50_000,
      volume24h: 100_000,
      txCount24h: 0,
      buys24h: 0,
    });

    const result = calculateOpportunityScore(token);
    expect(result.missingData).toContain('buyPressure');
    // Confidence can be medium or low depending on other missing fields
    expect(['medium', 'low']).toContain(result.confidence);
  });

  it('mid-tier token → score between 30 and 70', () => {
    const token = makeToken({
      liquidity: 25_000,
      volume24h: 25_000, // ratio 1 → 12 pts
      priceChange5m: 5,
      priceChange1h: 10,
      ageHours: 8, // < 12h → 6 pts
      txCount24h: 100,
      buys24h: 55, // 55% → 5 pts
    });

    const result = calculateOpportunityScore(token);
    expect(result.score).toBeGreaterThanOrEqual(30);
    expect(result.score).toBeLessThanOrEqual(70);
  });
});

// ---------------------------------------------------------------------------
// hitungSkor — bug fixes (T1)
// ---------------------------------------------------------------------------

describe('hitungSkor — mcap/age bug fixes', () => {
  it('mcap=0 → does NOT get "mcap rendah" points (must be 0 for mcap component)', () => {
    const base = makeToken({ liquidity: 0, volume24h: 0, priceChange1h: 0, txCount24h: 0 });
    const withZeroMcap = makeToken({ ...base, marketCap: 0 });
    const withPositiveMcap = makeToken({ ...base, marketCap: 50_000 });
    // Zero mcap should score same or less than positive known mcap
    // (mcap=0 must NOT receive "mcap rendah" bonus)
    const scoreZero = hitungSkor(withZeroMcap);
    const scoreKnown = hitungSkor(withPositiveMcap);
    // With mcap=0 no bonus; with mcap=50_000 bonus applies
    expect(scoreZero).toBeLessThanOrEqual(scoreKnown);
    // More specifically: mcap=0 gets 0 mcap points, not 8 or 10
    // Create a no-other-signal token and verify
    const noSignal = makeToken({ marketCap: 0, liquidity: 0, volume24h: 0, priceChange1h: 0, txCount24h: 0, ageHours: 999 });
    expect(hitungSkor(noSignal)).toBe(0);
  });

  it('mcap=null → 0 mcap points (no bonus)', () => {
    // null/undefined mcap treated as unknown, no points
    const token = makeToken({ marketCap: undefined as unknown as number, liquidity: 0, volume24h: 0, priceChange1h: 0, txCount24h: 0, ageHours: 999 });
    expect(hitungSkor(token)).toBe(0);
  });

  it('ageHours=0 → no age bonus, NOT treated as 999h', () => {
    // ageHours=0 means unknown — previously || 999 would treat as 999h (no bonus)
    // Now: Number.isFinite(0) && 0 > 0 is false → no bonus
    const tokenAge0 = makeToken({ ageHours: 0, liquidity: 0, volume24h: 0, txCount24h: 0 });
    const tokenAge999 = makeToken({ ageHours: 999, liquidity: 0, volume24h: 0, txCount24h: 0 });
    // Both should get 0 age bonus (consistent, no spurious points from unknown age)
    expect(hitungSkor(tokenAge0)).toBe(hitungSkor(tokenAge999));
  });

  it('ageHours=NaN → handled via Number.isFinite, no crash, 0 age bonus', () => {
    const token = makeToken({ ageHours: NaN, liquidity: 0, volume24h: 0, txCount24h: 0 });
    expect(() => hitungSkor(token)).not.toThrow();
    // Should be finite integer
    const score = hitungSkor(token);
    expect(Number.isFinite(score)).toBe(true);
    expect(Number.isInteger(score)).toBe(true);
  });

  it('all results are integers 0–100 (clamp)', () => {
    const extreme = makeToken({
      liquidity: 1_000_000,
      volume24h: 100_000_000,
      priceChange5m: 1000,
      priceChange1h: 1000,
      priceChange6h: 1000,
      priceChange24h: 1000,
      ageHours: 0.1,
      txCount24h: 100_000,
      buys24h: 90_000,
      marketCap: 50_000,
      isBoosted: true,
    });
    const score = hitungSkor(extreme);
    expect(score).toBeGreaterThanOrEqual(0);
    expect(score).toBeLessThanOrEqual(100);
    expect(Number.isInteger(score)).toBe(true);
  });
});

describe('hitungGemScore — mcap/age bug fixes', () => {
  it('marketCap=0 → no mcap bonus (not "< 300_000")', () => {
    // Previously: marketCap < 300_000 is true for 0, giving +2 points
    // Fix: must be marketCap > 0 && marketCap < 300_000
    const tokenNoMcap = makeToken({ marketCap: 0, ageHours: 999, priceChange1h: 0, liquidity: 0, volume24h: 0, txCount24h: 0 });
    const result = hitungGemScore(tokenNoMcap);
    // Should be 'NORMAL' (0 poin)
    expect(result).toBe('NORMAL');
  });

  it('ageHours=NaN → no crash, returns valid gem score string', () => {
    const token = makeToken({ ageHours: NaN });
    expect(() => hitungGemScore(token)).not.toThrow();
    const validScores = ['ULTRA GEM', 'GEM', 'POTENTIAL', 'WATCH', 'NORMAL'];
    expect(validScores).toContain(hitungGemScore(token));
  });
});

// ---------------------------------------------------------------------------
// calculateRiskScore
// ---------------------------------------------------------------------------

describe('calculateRiskScore', () => {
  it('clean token (authorities revoked, low concentration, no flags) → score <= 30', () => {
    const token = makeToken({
      top10HolderPercent: 10,
      liquidity: 50_000,
      redFlags: [],
      risk: {
        score: 'LOW',
        flags: [],
        details: {
          mintAuthorityRevoked: true,
          freezeAuthorityRevoked: true,
          top10HolderPercent: 10,
          liquidityUsd: 50_000,
          poolAgeDays: 30,
        },
      },
    });

    const result = calculateRiskScore(token);
    // liquidityLockEvidence is listed in missingData (flag only, no score impact — GH-F07).
    // Clean token with all authorities revoked and low concentration → score = 0.
    expect(result.score).toBeLessThanOrEqual(30);
  });

  it('risky token (mint NOT revoked, top10 = 85%, 4 red flags) → score >= 70', () => {
    const token = makeToken({
      top10HolderPercent: 85,
      liquidity: 2_000,
      redFlags: ['flag1', 'flag2', 'flag3', 'flag4'],
      risk: {
        score: 'HIGH',
        flags: [],
        details: {
          mintAuthorityRevoked: false,
          freezeAuthorityRevoked: false,
          top10HolderPercent: 85,
          liquidityUsd: 2_000,
          poolAgeDays: 1,
        },
      },
    });

    const result = calculateRiskScore(token);
    expect(result.score).toBeGreaterThanOrEqual(70);
  });

  it('missing risk data → missingData includes mint and freeze authority fields, confidence low', () => {
    const token = makeToken({
      top10HolderPercent: null,
      risk: undefined,
    });

    const result = calculateRiskScore(token);
    expect(result.missingData).toContain('mintAuthority');
    expect(result.missingData).toContain('freezeAuthority');
    expect(result.confidence).toBe('low');
  });

  it('null top10HolderPercent → missingData includes top10HolderPercent', () => {
    const token = makeToken({
      top10HolderPercent: null,
      risk: {
        score: 'LOW',
        flags: [],
        details: {
          mintAuthorityRevoked: true,
          freezeAuthorityRevoked: true,
          top10HolderPercent: 0,
          liquidityUsd: 10_000,
          poolAgeDays: 10,
        },
      },
    });

    const result = calculateRiskScore(token);
    expect(result.missingData).toContain('top10HolderPercent');
  });
});
