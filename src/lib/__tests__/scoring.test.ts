import { describe, it, expect } from 'vitest';
import { calculateOpportunityScore, calculateRiskScore } from '../scoring';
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
      ageHours: 0.5,      // < 1h → 15 pts
      txCount24h: 500,
      buys24h: 380,       // 76% → 15 pts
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
      volume24h: 25_000,   // ratio 1 → 12 pts
      priceChange5m: 5,
      priceChange1h: 10,
      ageHours: 8,         // < 12h → 6 pts
      txCount24h: 100,
      buys24h: 55,         // 55% → 5 pts
    });

    const result = calculateOpportunityScore(token);
    expect(result.score).toBeGreaterThanOrEqual(30);
    expect(result.score).toBeLessThanOrEqual(70);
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
    // liquidityLockEvidence always adds 20; with no other risk → score = 20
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
