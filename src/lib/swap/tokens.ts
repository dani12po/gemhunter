/**
 * Token metadata shared by SwapUI and TokenSelectorModal (single source).
 * Pure data + pure helpers — no React, no network.
 */

export interface SwapToken {
  symbol: string;
  mint: string;
  decimals: number;
  name: string;
  logoURI?: string;
}

export const SOL_MINT = 'So11111111111111111111111111111111111111112';

/** Curated default token list (popular pairs). */
export const POPULAR_TOKENS: readonly SwapToken[] = [
  {
    symbol: 'SOL',
    mint: SOL_MINT,
    decimals: 9,
    name: 'Solana',
    logoURI:
      'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/solana/info/logo.png',
  },
  {
    symbol: 'USDC',
    mint: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
    decimals: 6,
    name: 'USD Coin',
    logoURI:
      'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/solana/assets/EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v/logo.png',
  },
  {
    symbol: 'USDT',
    mint: 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB',
    decimals: 6,
    name: 'Tether USD',
    logoURI:
      'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/solana/assets/Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB/logo.png',
  },
  {
    symbol: 'BONK',
    mint: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263',
    decimals: 5,
    name: 'Bonk',
    logoURI: 'https://arweave.net/hQiPZOsRZXGXBJd_82PhVdlM_hACsT_q6wqwf5cSY7I',
  },
  {
    symbol: 'JUP',
    mint: 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN',
    decimals: 6,
    name: 'Jupiter',
    logoURI: 'https://static.jup.ag/jup/icon.png',
  },
  {
    symbol: 'RAY',
    mint: '4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R',
    decimals: 6,
    name: 'Raydium',
    logoURI:
      'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/solana/assets/4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R/logo.png',
  },
] as const;

const BASE58_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

export const SOL_TOKEN: SwapToken = POPULAR_TOKENS[0];
export const DEFAULT_TO_TOKEN: SwapToken = POPULAR_TOKENS[1];

/** True when the string is a plausible base58 Solana address. */
export function isBase58Address(addr: string): boolean {
  return BASE58_RE.test(addr.trim());
}

/**
 * Format a raw (integer, string) token amount for display.
 * Uses BigInt parsing — no float precision loss for large raw values.
 */
export function formatTokenAmount(raw: string | number, decimals: number): string {
  let n: bigint;
  try {
    n = BigInt(typeof raw === 'string' ? raw : Math.trunc(raw));
  } catch {
    return '—';
  }
  if (n < 0n) return '—';
  const div = 10n ** BigInt(decimals);
  const whole = n / div;
  const frac = (n % div).toString().padStart(decimals, '0').replace(/0+$/, '');
  const wholeStr = whole.toLocaleString('en-US');
  if (!frac) return wholeStr;
  const shown = frac.length > 6 ? frac.slice(0, 6) : frac;
  return `${wholeStr}.${shown}`;
}

/**
 * Convert a decimal amount string to raw integer units (floor), BigInt-safe.
 * Returns '' for empty/invalid/non-positive input.
 */
export function amountToRaw(amount: string, decimals: number): string {
  const trimmed = amount.trim();
  if (!/^\d+(\.\d+)?$/.test(trimmed)) return '';
  const [intPart, fracPart = ''] = trimmed.split('.');
  if (fracPart.length > decimals) {
    const truncated = fracPart.slice(0, decimals);
    const raw = BigInt(intPart || '0') * 10n ** BigInt(decimals) + BigInt(truncated.padEnd(decimals, '0'));
    return raw.toString();
  }
  const raw = BigInt(intPart || '0') * 10n ** BigInt(decimals) + BigInt(fracPart.padEnd(decimals, '0'));
  return raw === 0n ? '' : raw.toString();
}

/** Parse a formatted balance string back into a plain number (for Max buttons). */
export function parseAmount(s: string): number {
  const n = parseFloat(s.replace(/,/g, ''));
  return Number.isFinite(n) && n > 0 ? n : 0;
}

/**
 * Converts a raw bigint amount to a plain decimal string WITHOUT thousands
 * separators — safe to feed back into the amount input (Max button).
 */
export function rawToAmountString(raw: bigint, decimals: number): string {
  const neg = raw < 0n;
  const abs = neg ? -raw : raw;
  const whole = abs / 10n ** BigInt(decimals);
  const frac = (abs % 10n ** BigInt(decimals)).toString().padStart(decimals, '0');
  const trimmed = frac.replace(/0+$/, '');
  const s = trimmed ? `${whole}.${trimmed}` : `${whole}`;
  return neg ? `-${s}` : s;
}
