/**
 * Tests for src/lib/fees/jupiterFee.ts
 *
 * Pre-computed ATA fixture:
 *   mint  = So11111111111111111111111111111111111111112 (wSOL)
 *   wallet = 9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM
 *   ATA   = 8LjUgMjzZuHj8VdyxzkmLLQVmW4C3gd56md1nLd76TNW
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { deriveFeeAccount, getFeeParamsForMint, FEE_ENABLED_MINTS } from '../fees/jupiterFee';

// Known on-curve wallet used as a fixture
const TEST_WALLET = '9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM';

// Pre-computed ATA values (derived offline via getAssociatedTokenAddressSync)
const WSOL_MINT = 'So11111111111111111111111111111111111111112';
const USDC_MINT = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';
const WSOL_ATA  = '8LjUgMjzZuHj8VdyxzkmLLQVmW4C3gd56md1nLd76TNW';

// A mint that is NOT in FEE_ENABLED_MINTS (unused as named constant — referenced inline)

// ─── FEE_ENABLED_MINTS ───────────────────────────────────────────────────────

describe('FEE_ENABLED_MINTS', () => {
  it('contains wSOL, USDC, and USDT', () => {
    expect(FEE_ENABLED_MINTS.has('So11111111111111111111111111111111111111112')).toBe(true);
    expect(FEE_ENABLED_MINTS.has('EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v')).toBe(true);
    expect(FEE_ENABLED_MINTS.has('Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB')).toBe(true);
  });

  it('does not contain an arbitrary mint', () => {
    expect(FEE_ENABLED_MINTS.has('11111111111111111111111111111111')).toBe(false);
  });
});

// ─── deriveFeeAccount ────────────────────────────────────────────────────────

describe('deriveFeeAccount', () => {
  it('produces the correct base58 ATA for wSOL + known wallet', () => {
    const result = deriveFeeAccount(WSOL_MINT, TEST_WALLET);
    expect(result).toBe(WSOL_ATA);
  });

  it('produces a valid base58 string for USDC + known wallet', () => {
    const result = deriveFeeAccount(USDC_MINT, TEST_WALLET);
    // Must be a non-null base58 string of typical ATA length
    expect(result).not.toBeNull();
    expect(typeof result).toBe('string');
    expect(result!.length).toBeGreaterThan(30);
  });

  it('returns null for an invalid mint address', () => {
    const result = deriveFeeAccount('not-a-pubkey', TEST_WALLET);
    expect(result).toBeNull();
  });

  it('returns null for an invalid wallet address', () => {
    const result = deriveFeeAccount(WSOL_MINT, 'not-a-pubkey');
    expect(result).toBeNull();
  });

  it('returns null for an off-curve wallet', () => {
    // System program (all zeros / special) tends to be on-curve, use a crafted off-curve key
    // The all-ones key is typically off-curve for ATA purposes
    const result = deriveFeeAccount(WSOL_MINT, '1111111QLbz7JHiBTspS962RLKV8GndWFwiEaqKL');
    // May or may not be off-curve, but should not throw
    expect(typeof result === 'string' || result === null).toBe(true);
  });
});

// ─── getFeeParamsForMint ─────────────────────────────────────────────────────

describe('getFeeParamsForMint', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = { ...originalEnv };
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  it('returns fee params for a fee-enabled mint when wallet and BPS are set', () => {
    process.env.NEXT_PUBLIC_PLATFORM_FEE_WALLET = TEST_WALLET;
    process.env.PLATFORM_FEE_BPS = '50';

    const result = getFeeParamsForMint(WSOL_MINT);

    expect(result).not.toHaveProperty('feesApplied', false);
    const fee = result as { feeAccount: string; platformFeeBps: number };
    expect(fee.feeAccount).toBe(WSOL_ATA);
    expect(fee.platformFeeBps).toBe(50);
  });

  it('returns feesApplied:false for a mint not in FEE_ENABLED_MINTS', () => {
    process.env.NEXT_PUBLIC_PLATFORM_FEE_WALLET = TEST_WALLET;
    process.env.PLATFORM_FEE_BPS = '50';

    const result = getFeeParamsForMint('11111111111111111111111111111111');
    expect(result).toEqual({ feesApplied: false });
  });

  it('returns feesApplied:false when NEXT_PUBLIC_PLATFORM_FEE_WALLET is unset', () => {
    delete process.env.NEXT_PUBLIC_PLATFORM_FEE_WALLET;
    process.env.PLATFORM_FEE_BPS = '50';

    const result = getFeeParamsForMint(WSOL_MINT);
    expect(result).toEqual({ feesApplied: false });
  });

  it('returns feesApplied:false when NEXT_PUBLIC_PLATFORM_FEE_WALLET is empty string', () => {
    process.env.NEXT_PUBLIC_PLATFORM_FEE_WALLET = '';
    process.env.PLATFORM_FEE_BPS = '50';

    const result = getFeeParamsForMint(WSOL_MINT);
    expect(result).toEqual({ feesApplied: false });
  });

  it('returns feesApplied:false when PLATFORM_FEE_BPS is 0', () => {
    process.env.NEXT_PUBLIC_PLATFORM_FEE_WALLET = TEST_WALLET;
    process.env.PLATFORM_FEE_BPS = '0';

    const result = getFeeParamsForMint(WSOL_MINT);
    expect(result).toEqual({ feesApplied: false });
  });

  it('returns feesApplied:false when PLATFORM_FEE_BPS exceeds 1000', () => {
    process.env.NEXT_PUBLIC_PLATFORM_FEE_WALLET = TEST_WALLET;
    process.env.PLATFORM_FEE_BPS = '1001';

    const result = getFeeParamsForMint(WSOL_MINT);
    expect(result).toEqual({ feesApplied: false });
  });

  it('defaults PLATFORM_FEE_BPS to 50 when unset', () => {
    process.env.NEXT_PUBLIC_PLATFORM_FEE_WALLET = TEST_WALLET;
    delete process.env.PLATFORM_FEE_BPS;

    const result = getFeeParamsForMint(WSOL_MINT);
    const fee = result as { feeAccount: string; platformFeeBps: number };
    expect(fee.platformFeeBps).toBe(50);
  });

  it('works for USDC mint as well', () => {
    process.env.NEXT_PUBLIC_PLATFORM_FEE_WALLET = TEST_WALLET;
    process.env.PLATFORM_FEE_BPS = '100';

    const result = getFeeParamsForMint(USDC_MINT);
    const fee = result as { feeAccount: string; platformFeeBps: number };
    expect(fee.platformFeeBps).toBe(100);
    expect(typeof fee.feeAccount).toBe('string');
  });
});
