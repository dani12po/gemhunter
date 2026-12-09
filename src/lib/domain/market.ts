/**
 * Normalized market data types for GEM HUNTER.
 *
 * These types form the canonical data contract for market data across all
 * chains and providers. Any provider adapter must map its raw output to
 * these shapes before returning data to the Intelligence Engine.
 *
 * ADDITIVE: NormalizedToken here is a NEW type in src/lib/domain/market.ts.
 * It coexists with the legacy NormalizedToken in src/lib/market/dexscreener.ts
 * (Solana-specific, used by existing UI). The domain type is the target shape
 * for the intelligence engine layer; migration is incremental.
 *
 * Amounts: use string for all monetary/token values to avoid float precision
 * loss. Never use number for token balances or prices.
 */

import type { ChainQualifiedAddress } from './identity';
import type { DataProvenance } from './provenance';

// ---------------------------------------------------------------------------
// Token entity
// ---------------------------------------------------------------------------

/**
 * Normalized token metadata valid across all chains.
 * Does NOT include price or liquidity — see NormalizedMarketSnapshot.
 */
export interface NormalizedToken {
  /** Chain-scoped unique identifier for this token. */
  assetId: ChainQualifiedAddress;
  name: string;
  symbol: string;
  decimals: number;
  /** Absolute URL of the token logo, or undefined if unavailable. */
  logoUri?: string;
  /** Arbitrary classification tags, e.g. ['stablecoin', 'bridged']. */
  tags: string[];
  provenance: DataProvenance;
}

// ---------------------------------------------------------------------------
// Market snapshot
// ---------------------------------------------------------------------------

/**
 * Point-in-time market data for a token/pair, normalized across providers.
 * All monetary values are decimal-safe strings (never floats).
 */
export interface NormalizedMarketSnapshot {
  /** Chain-scoped unique identifier for the base token. */
  assetId: ChainQualifiedAddress;
  /** Current price in USD as a decimal string, e.g. '0.000012345'. */
  priceUsd: string;
  /** Current price in the native quote currency as a decimal string. */
  priceNative: string;
  /** Total liquidity (both sides) in USD as a decimal string. */
  liquidity24hUsd: string;
  /** 24-hour trading volume in USD as a decimal string. */
  volume24hUsd: string;
  /** 5-minute trading volume in USD as a decimal string. */
  volume5mUsd: string;
  /** Percentage price change over the last 5 minutes. Undefined if unavailable. */
  priceChange5m?: number;
  /** Percentage price change over the last hour. Undefined if unavailable. */
  priceChange1h?: number;
  /** Percentage price change over the last 24 hours. Undefined if unavailable. */
  priceChange24h?: number;
  /** Fully-diluted market cap in USD as a decimal string. Undefined if unavailable. */
  marketCapUsd?: string;
  /** Total transaction count in the last 24 hours. */
  txCount24h: number;
  /** Buy-side transaction count in the last 24 hours. Undefined if unavailable. */
  buys24h?: number;
  /** Sell-side transaction count in the last 24 hours. Undefined if unavailable. */
  sells24h?: number;
  /** DEX pair/pool contract address. */
  pairAddress: string;
  /** DEX identifier, e.g. 'raydium', 'uniswap-v3'. */
  dexId: string;
  provenance: DataProvenance;
}
