/** Shared types for the liquidity feature (T4). */

export type NetworkMode = 'devnet' | 'mainnet';
export type TxStatus = 'idle' | 'building' | 'signing' | 'confirming' | 'success' | 'error';
export type PageTab = 'add' | 'remove';

export interface TokenMeta {
  mint: string;
  symbol: string;
  name: string;
  decimals: number;
  logoURI?: string;
  created_at?: number;
  supply?: bigint;
}

export interface PoolInfo {
  exists: boolean;
  poolId: string;
  lpMint: string;
  lpDecimals: number;
  feeConfigIndex: number;
  tradeFeeRate: number;
  reserveA: bigint;
  reserveB: bigint;
  lpSupply: bigint;
}

export interface UserPoolPosition {
  lpBalance: string;
  lpBalanceRaw: bigint;
  sharePercent: string;
  valueA: string;
  valueB: string;
}

export interface DetectedLpPool {
  poolId: string;
  lpMint: string;
  lpDecimals: number;
  lpBalanceRaw: bigint;
  lpBalance: string;
  mintA: string;
  mintB: string;
  symbolA: string;
  symbolB: string;
  decimalsA: number;
  decimalsB: number;
  reserveA: bigint;
  reserveB: bigint;
  lpSupply: bigint;
  tradeFeeRate: number;
  sharePercent: string;
  poolName: string;
}

export const SOL_MINT = 'So11111111111111111111111111111111111111112';
