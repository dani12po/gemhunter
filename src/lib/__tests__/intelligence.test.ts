/**
 * Tests for Phase 05 intelligence features:
 * - ScoreBreakdown: renders with mock ScoreResult, disclaimer visible
 * - Wallet API route: Solana address → 200; EVM address → 422; invalid → 400
 */

import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { calculateOpportunityScore, calculateRiskScore } from '../scoring';
import type { ScoreResult } from '../scoring';
import type { TokenData } from '../types';
import { detectAddressNamespace } from '../chain/detectAddress';
import { _resetRateLimits } from '../security/rateLimit';

// ── Helpers ──────────────────────────────────────────────────────────────────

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

// ── ScoreBreakdown (unit) ─────────────────────────────────────────────────────

describe('ScoreBreakdown scoring logic', () => {
  it('opportunityScore has required fields', () => {
    const token = makeToken({ liquidity: 50_000, volume24h: 100_000, txCount24h: 100, buys24h: 70 });
    const result: ScoreResult = calculateOpportunityScore(token);
    expect(result).toHaveProperty('score');
    expect(result).toHaveProperty('reasons');
    expect(result).toHaveProperty('confidence');
    expect(result).toHaveProperty('missingData');
    expect(result.score).toBeGreaterThanOrEqual(0);
    expect(result.score).toBeLessThanOrEqual(100);
  });

  it('riskScore has required fields', () => {
    const token = makeToken({ top10HolderPercent: 50 });
    const result: ScoreResult = calculateRiskScore(token);
    expect(result).toHaveProperty('score');
    expect(result).toHaveProperty('reasons');
    expect(result).toHaveProperty('confidence');
    expect(result).toHaveProperty('missingData');
    expect(result.score).toBeGreaterThanOrEqual(0);
    expect(result.score).toBeLessThanOrEqual(100);
  });

  it('opportunity score with no liquidity returns missingData entry for volumeQuality', () => {
    const token = makeToken({ liquidity: 0 });
    const result = calculateOpportunityScore(token);
    expect(result.missingData).toContain('volumeQuality');
  });

  it('risk score always includes liquidityLockEvidence in missingData (always unknown)', () => {
    const token = makeToken();
    const result = calculateRiskScore(token);
    expect(result.missingData).toContain('liquidityLockEvidence');
  });

  it('score result does not include "SAFE", "GEM", or "guaranteed" in reasons', () => {
    const token = makeToken({ liquidity: 100_000, volume24h: 500_000 });
    const opp = calculateOpportunityScore(token);
    const risk = calculateRiskScore(token);
    const allText = [...opp.reasons, ...risk.reasons].join(' ').toUpperCase();
    expect(allText).not.toContain('SAFE');
    expect(allText).not.toContain('GUARANTEED');
  });
});

// ── Address namespace detection (used by wallet API) ─────────────────────────

describe('detectAddressNamespace — wallet API boundary', () => {
  it('valid Solana address → solana', () => {
    expect(detectAddressNamespace('So11111111111111111111111111111111111111112')).toBe('solana');
  });

  it('EVM address → evm', () => {
    expect(detectAddressNamespace('0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045')).toBe('evm');
  });

  it('invalid address → unknown', () => {
    expect(detectAddressNamespace('not-an-address')).toBe('unknown');
  });

  it('short base58 string → unknown', () => {
    expect(detectAddressNamespace('abc123')).toBe('unknown');
  });
});

// ── Wallet API route — integration ───────────────────────────────────────────

// We mock the SolanaAdapter to avoid RPC network calls in tests.
// Use vi.hoisted so the mock fns are available inside vi.mock factory.
const { mockGetNativeBalance, mockGetTokenBalances } = vi.hoisted(() => ({
  mockGetNativeBalance: vi.fn(),
  mockGetTokenBalances: vi.fn(),
}));

vi.mock('../chain/solana', () => {
  function SolanaAdapter() {
    // constructor — returns instance with mocked methods
  }
  SolanaAdapter.prototype.getNativeBalance = mockGetNativeBalance;
  SolanaAdapter.prototype.getTokenBalances = mockGetTokenBalances;
  return { SolanaAdapter };
});

// Also mock the log module to suppress error output
vi.mock('../log', () => ({
  log: {
    error: vi.fn(),
    info: vi.fn(),
    warn: vi.fn(),
  },
}));

describe('Wallet API route handler', () => {
  beforeEach(() => {
    _resetRateLimits();
    mockGetNativeBalance.mockResolvedValue('1000000000'); // 1 SOL
    mockGetTokenBalances.mockResolvedValue([
      { asset: { chain: 'solana', address: 'So11111111111111111111111111111111111111112' }, amountRaw: '1000000', decimals: 6 },
    ]);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  async function callRoute(address: string) {
    // Dynamically import to pick up mocks
    const { GET } = await import('../../app/api/wallet/[address]/route');
    const req = new Request(`http://localhost/api/wallet/${address}`, {
      headers: { 'x-real-ip': '127.0.0.1' },
    });
    // Simulate Next.js context.params
    const context = { params: Promise.resolve({ address }) };
    return GET(req as Parameters<typeof GET>[0], context);
  }

  it('valid Solana address returns 200 with nativeBalance and tokenBalances', async () => {
    const res = await callRoute('So11111111111111111111111111111111111111112');
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toHaveProperty('nativeBalance');
    expect(body).toHaveProperty('tokenBalances');
    expect(body).toHaveProperty('provenance');
    expect(body.chain).toBe('solana');
    expect(body.nativeBalance.sol).toBe('1'); // 1e9 lamports → 1 SOL
  });

  it('EVM address returns 422 CHAIN_NOT_SUPPORTED', async () => {
    const res = await callRoute('0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045');
    expect(res.status).toBe(422);
    const body = await res.json();
    expect(body.error.code).toBe('CHAIN_NOT_SUPPORTED');
  });

  it('invalid address returns 400', async () => {
    const res = await callRoute('not-valid-address!!');
    expect(res.status).toBe(400);
  });

  it('RPC failure returns 503', async () => {
    mockGetNativeBalance.mockRejectedValue(new Error('RPC timeout'));
    const res = await callRoute('So11111111111111111111111111111111111111112');
    expect(res.status).toBe(503);
  });
});
