import { describe, it, expect } from 'vitest';
import { normalizeMarketData, DataValidationError } from '../dex/index';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function validPair(overrides: Record<string, any> = {}): Record<string, any> {
  return {
    pairAddress: 'pair123abc',
    chainId: 'solana',
    baseToken: { address: 'TokenAddressABC', symbol: 'ABC', name: 'Token ABC' },
    priceUsd: '0.0042',
    liquidity: { usd: 50000 },
    volume: { h24: 25000 },
    marketCap: 100000,
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('normalizeMarketData', () => {
  it('valid full pair → correct MarketSnapshot fields', () => {
    const result = normalizeMarketData(validPair());

    expect(result.priceUsd).toBe('0.0042');
    expect(result.liquidityUsd).toBe('50000');
    expect(result.volume24hUsd).toBe('25000');
    expect(result.source).toBe('dexscreener');
    expect(result.maxStaleMs).toBe(60_000);
    expect(result.asset.address).toBe('TokenAddressABC');
  });

  it('missing pairAddress → throws DataValidationError with field pairAddress', () => {
    const raw = validPair({ pairAddress: undefined });
    expect(() => normalizeMarketData(raw)).toThrow(DataValidationError);
    try {
      normalizeMarketData(raw);
    } catch (e) {
      expect((e as DataValidationError).field).toBe('pairAddress');
    }
  });

  it('missing baseToken.address → throws DataValidationError with field baseToken.address', () => {
    const raw = validPair({ baseToken: { symbol: 'ABC' } });
    expect(() => normalizeMarketData(raw)).toThrow(DataValidationError);
    try {
      normalizeMarketData(raw);
    } catch (e) {
      expect((e as DataValidationError).field).toBe('baseToken.address');
    }
  });

  it('priceUsd as number → valid, coerced to string', () => {
    const raw = validPair({ priceUsd: 0.0042 });
    const result = normalizeMarketData(raw);
    expect(typeof result.priceUsd).toBe('string');
    expect(result.priceUsd).toBe('0.0042');
  });

  it('liquidity.usd missing → throws DataValidationError with field liquidity.usd', () => {
    const raw = validPair({ liquidity: {} });
    expect(() => normalizeMarketData(raw)).toThrow(DataValidationError);
    try {
      normalizeMarketData(raw);
    } catch (e) {
      expect((e as DataValidationError).field).toBe('liquidity.usd');
    }
  });

  it('raw = null → throws DataValidationError with field root', () => {
    expect(() => normalizeMarketData(null)).toThrow(DataValidationError);
    try {
      normalizeMarketData(null);
    } catch (e) {
      expect((e as DataValidationError).field).toBe('root');
    }
  });

  it('raw = string → throws DataValidationError', () => {
    expect(() => normalizeMarketData('invalid')).toThrow(DataValidationError);
  });
});
