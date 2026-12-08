/** Shared types for the Burn LP feature (T5). */

export interface LiquidityPosition {
  poolAddress: string;
  dex: string;
  lpTokenMint: string;
  lpBalance: string; // UI amount
  lpBalanceRaw: bigint; // raw base units
  lpDecimals: number;
  valueUSD: number;
}

export interface BurnResult {
  success: boolean;
  txSignature?: string;
  message: string;
}

// Known Raydium CPMM program IDs — a token is an LP token only if its
// mintAuthority equals one of these addresses. Guard (T5) — never remove.
export const RAYDIUM_CPMM_MAINNET = 'CPMMoo8L3F4NbTegBCKVNunggL7H1ZpdTHKxQB5qKP1C';
export const RAYDIUM_CPMM_DEVNET = 'CPMDWBwJDtYax9qW7AyRuVC19Cc4L4Vcy4n2BHAbHkCW';
