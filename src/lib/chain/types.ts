/**
 * Normalized domain types for GEM HUNTER multi-chain platform.
 * Amounts MUST use bigint or string integer base units — never float.
 * Decimals are carried separately and used only for display formatting.
 */

// Forward-declare DataProvenance to avoid a circular import between chain/types
// and domain/provenance. The domain barrel exports the canonical type; this
// import-type pulls it in without creating a runtime dependency.
import type { DataProvenance } from '../domain/provenance';

// ---------------------------------------------------------------------------
// Chain and Asset identifiers
// ---------------------------------------------------------------------------

/** Canonical chain identifier. Format: "<namespace>:<id>" e.g. "solana:mainnet-beta", "evm:1". */
export type ChainId = string & { readonly __brand: 'ChainId' };

export function chainId(namespace: string, id: string | number): ChainId {
  return `${namespace}:${id}` as ChainId;
}

export const CHAIN_IDS = {
  SOLANA_MAINNET: chainId('solana', 'mainnet-beta'),
  SOLANA_DEVNET: chainId('solana', 'devnet'),
  EVM_ETHEREUM: chainId('evm', 1),
  EVM_BNB: chainId('evm', 56),
  EVM_BASE: chainId('evm', 8453),
  EVM_ARBITRUM: chainId('evm', 42161),
  EVM_POLYGON: chainId('evm', 137),
  SUI_MAINNET: chainId('sui', 'mainnet'),
  TON_MAINNET: chainId('ton', 'mainnet'),
  AVALANCHE: chainId('evm', 43114),
} as const;

/**
 * Canonical asset identifier scoped to a chain.
 * Native assets use their canonical representation (e.g. "native" or the wrapped mint).
 */
export interface AssetId {
  chain: ChainId;
  /** Mint address (Solana), contract address (EVM), or 'native'. */
  address: string;
}

export function assetId(chain: ChainId, address: string): AssetId {
  return { chain, address };
}

// ---------------------------------------------------------------------------
// Token metadata and provenance
// ---------------------------------------------------------------------------

export type MetadataSource = 'on-chain' | 'jupiter' | 'dexscreener' | 'coingecko' | 'manual';

export interface TokenMetadata {
  asset: AssetId;
  symbol: string;
  name: string;
  decimals: number;
  logoURI?: string;
  /** Where this metadata was sourced from. */
  source: MetadataSource;
  /** Unix ms timestamp when this was fetched. */
  fetchedAt: number;
  /** True if mint authority has been revoked (Solana) or renounced (EVM). */
  mintAuthorityRevoked?: boolean;
  /** True if freeze authority has been revoked. */
  freezeAuthorityRevoked?: boolean;
}

// ---------------------------------------------------------------------------
// Market data
// ---------------------------------------------------------------------------

export interface MarketSnapshot {
  asset: AssetId;
  /** Price in USD as a string to avoid float precision loss. */
  priceUsd: string;
  /** Liquidity in USD as a string. */
  liquidityUsd: string;
  /** 24h volume in USD as a string. */
  volume24hUsd: string;
  /** Market cap in USD as a string, if available. */
  marketCapUsd?: string;
  /** FDV in USD as a string, if available. */
  fdvUsd?: string;
  priceChange24h?: number;
  source: string;
  /** Unix ms timestamp of this snapshot. */
  timestamp: number;
  /** Max acceptable age in ms before this snapshot is considered stale. */
  maxStaleMs: number;
}

// ---------------------------------------------------------------------------
// Pairs / Pools
// ---------------------------------------------------------------------------

export interface PoolReserve {
  asset: AssetId;
  /** Raw reserve amount in base units (bigint-safe string). */
  amountRaw: string;
  decimals: number;
}

export interface PairInfo {
  chain: ChainId;
  pairAddress: string;
  dex: string;
  baseAsset: AssetId;
  quoteAsset: AssetId;
  reserveBase: PoolReserve;
  reserveQuote: PoolReserve;
  /** LP token mint/address if applicable. */
  lpMint?: string;
  lpDecimals?: number;
  /** LP total supply in base units as string. */
  lpSupplyRaw?: string;
  createdAt?: number;
}

// ---------------------------------------------------------------------------
// Wallet activity
// ---------------------------------------------------------------------------

export interface WalletActivity {
  chain: ChainId;
  wallet: string;
  txSignature: string;
  timestamp: number;
  type: 'swap' | 'transfer' | 'liquidity_add' | 'liquidity_remove' | 'burn' | 'other';
  assets: Array<{ asset: AssetId; amountRaw: string; decimals: number; direction: 'in' | 'out' }>;
}

// ---------------------------------------------------------------------------
// Risk findings
// ---------------------------------------------------------------------------

export type RiskSeverity = 'critical' | 'high' | 'medium' | 'low' | 'info';

export interface RiskFinding {
  id: string;
  severity: RiskSeverity;
  category: 'contract' | 'liquidity' | 'holder' | 'activity' | 'metadata';
  title: string;
  description: string;
  /** Machine-readable evidence supporting this finding. */
  evidence: Record<string, unknown>;
  /** 0–1 confidence in this finding. */
  confidence: number;
  observedAt: number;
}

export interface RiskReport {
  asset: AssetId;
  findings: RiskFinding[];
  overallSeverity: RiskSeverity;
  generatedAt: number;
  /** Data sources consulted. */
  sources: string[];
  /**
   * Structured provenance for each data source consulted.
   * Optional for backward compatibility — populated by analyzeTokenRiskV2.
   */
  provenance?: DataProvenance[];
  /**
   * Overall confidence in this report (derived from finding confidences).
   * Optional for backward compatibility.
   */
  confidence?: 'high' | 'medium' | 'low' | 'unknown';
  /**
   * Fields that could not be checked due to missing or inaccessible data.
   * Optional for backward compatibility.
   */
  missingData?: string[];
}

// ---------------------------------------------------------------------------
// Quotes, routes, transaction previews
// ---------------------------------------------------------------------------

export interface QuoteRoute {
  steps: Array<{
    dex: string;
    inputAsset: AssetId;
    outputAsset: AssetId;
    /** Percentage of this route's volume going through this step. */
    portion: number;
  }>;
}

export interface SwapQuote {
  chain: ChainId;
  inputAsset: AssetId;
  outputAsset: AssetId;
  /** Raw input amount (base units, string). */
  inputAmountRaw: string;
  /** Raw output amount (base units, string). */
  outputAmountRaw: string;
  /** Minimum output after slippage (base units, string). */
  minOutputRaw: string;
  slippageBps: number;
  priceImpactBps: number;
  platformFeeBps: number;
  route: QuoteRoute;
  provider: string;
  validUntil: number;
}

export interface TransactionPreview {
  chain: ChainId;
  estimatedFee: string;
  estimatedFeeUsd?: string;
  actions: string[];
  warnings: string[];
}

// ---------------------------------------------------------------------------
// Subscription entitlement
// ---------------------------------------------------------------------------

export type SubscriptionPlan = 'free' | 'starter' | 'pro' | 'elite';

export interface SubscriptionEntitlement {
  wallet: string;
  chain: ChainId;
  plan: SubscriptionPlan;
  /** Unix ms expiry. 0 = no expiry (free tier). */
  expiresAt: number;
  /** True if verified on-chain at time of check. */
  verified: boolean;
  verifiedAt: number;
}

// ---------------------------------------------------------------------------
// Capability map
// ---------------------------------------------------------------------------

/** All capabilities a chain adapter may support. Each is true/false. */
export interface CapabilityMap {
  getNativeBalance: boolean;
  getTokenBalances: boolean;
  getTokenMetadata: boolean;
  discoverPairs: boolean;
  getMarketData: boolean;
  getTransaction: boolean;
  simulateTransaction: boolean;
  buildSwap: boolean;
  getRiskData: boolean;
}

// ---------------------------------------------------------------------------
// Capability matrix (Phase 04) — per-capability status
// ---------------------------------------------------------------------------

/**
 * Fine-grained status for a single capability on a given chain.
 * - 'active'   : implemented, tested, and production-ready
 * - 'partial'  : implemented for read-only or limited scenarios, tests pass
 * - 'planned'  : on the roadmap but not yet implemented
 * - 'disabled' : intentionally turned off (e.g. testnet-only restriction)
 */
export type CapabilityStatus = 'active' | 'partial' | 'planned' | 'disabled';

/** Per-capability status matrix for a chain registry entry. */
export interface ChainCapabilityMatrix {
  getNativeBalance: CapabilityStatus;
  getTokenBalances: CapabilityStatus;
  getTokenMetadata: CapabilityStatus;
  discoverPairs: CapabilityStatus;
  getMarketData: CapabilityStatus;
  getTransaction: CapabilityStatus;
  buildSwap: CapabilityStatus;
  getRiskData: CapabilityStatus;
  simulateTransaction: CapabilityStatus;
}

/**
 * Chain namespace — matches the namespace used in ChainId and detectAddressNamespace.
 */
export type ChainNamespace = 'solana' | 'evm' | 'sui' | 'ton';

/**
 * Full registry entry with per-capability status matrix.
 * This is an extended version of the existing ChainRegistryEntry in registry.ts;
 * the registry module re-exports this type.
 */
export interface ChainRegistryEntryV2 {
  id: string;
  namespace: ChainNamespace;
  name: string;
  nativeCurrency: { symbol: string; decimals: number };
  explorerUrl?: string;
  rpcUrl?: string;
  chainStatus: 'active' | 'partial' | 'planned' | 'disabled';
  capabilities: ChainCapabilityMatrix;
  isTestnet: boolean;
}
