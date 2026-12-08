/**
 * Pure liquidity math, extracted verbatim from the former liquidity page
 * monolith (T4). No React, no RPC — unit-tested in
 * src/lib/__tests__/liquidityMath.test.ts.
 */

import Decimal from 'decimal.js';

Decimal.set({ precision: 30 });

export interface PoolMathInfo {
  lpSupply: bigint;
  reserveA: bigint;
  reserveB: bigint;
}

const MINIMUM_LIQUIDITY = 1000n;

/** Formats raw base units as a decimal string with `dp` fractional digits. */
export function formatAmount(raw: bigint, decimals: number, dp = 4): string {
  if (raw === 0n) return '0';
  const divisor = BigInt(10 ** decimals);
  const whole = raw / divisor;
  const frac = raw % divisor;
  const fracStr = frac.toString().padStart(decimals, '0').slice(0, dp);
  return `${whole}.${fracStr}`;
}

/** Converts a decimal amount string to raw base units (Decimal.js, no float). */
export function toRaw(amount: string, decimals: number): bigint {
  if (!amount || isNaN(parseFloat(amount))) return 0n;
  try {
    const d = new Decimal(amount).mul(new Decimal(10).pow(decimals));
    return BigInt(d.toFixed(0));
  } catch {
    return 0n;
  }
}

/** LP tokens minted for adding rawA/rawB (initial + proportional cases). */
export function calcLpReceived(pool: PoolMathInfo, rawA: bigint, rawB: bigint): bigint {
  if (pool.lpSupply === 0n || pool.reserveA === 0n || pool.reserveB === 0n) {
    const product = rawA * rawB;
    const sqrt = BigInt(Math.floor(Math.sqrt(Number(product))));
    return sqrt > MINIMUM_LIQUIDITY ? sqrt - MINIMUM_LIQUIDITY : 0n;
  }
  const lpFromA = (rawA * pool.lpSupply) / pool.reserveA;
  const lpFromB = (rawB * pool.lpSupply) / pool.reserveB;
  return lpFromA < lpFromB ? lpFromA : lpFromB;
}

/** Token amounts withdrawn when burning `lpBurned` LP tokens. */
export function calcRemoveOutput(
  pool: PoolMathInfo,
  lpBurned: bigint,
): { outA: bigint; outB: bigint } {
  if (pool.lpSupply === 0n) return { outA: 0n, outB: 0n };
  return {
    outA: (lpBurned * pool.reserveA) / pool.lpSupply,
    outB: (lpBurned * pool.reserveB) / pool.lpSupply,
  };
}

/** Pool price ratio A/B from raw reserves, adjusted for decimals. */
export function poolRatio(
  pool: PoolMathInfo,
  decimalsA: number,
  decimalsB: number,
): string {
  if (pool.reserveA === 0n || pool.reserveB === 0n) return '0';
  try {
    const a = new Decimal(pool.reserveA.toString()).div(new Decimal(10).pow(decimalsA));
    const b = new Decimal(pool.reserveB.toString()).div(new Decimal(10).pow(decimalsB));
    return a.div(b).toFixed(6);
  } catch {
    return '0';
  }
}

/** User's share of the pool in percent (string, 4 dp). */
export function sharePercent(lpBalanceRaw: bigint, lpSupply: bigint): string {
  if (lpSupply <= 0n) return '0';
  // scale by 10^4 to keep precision, then restore percentage
  const scaled = (lpBalanceRaw * 10_000n * 100n) / lpSupply;
  const whole = scaled / 10_000n;
  const frac = scaled % 10_000n;
  return `${whole}.${frac.toString().padStart(4, '0')}`;
}

export function isValidSolanaAddress(s: string): boolean {
  return /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(s.trim());
}

export function shortAddr(s: string): string {
  return s.length > 12 ? `${s.slice(0, 6)}...${s.slice(-4)}` : s;
}

export function copyToClipboard(text: string) {
  navigator.clipboard.writeText(text).catch(() => {});
}
