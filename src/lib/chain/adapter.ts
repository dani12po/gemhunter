import type {
  ChainId,
  AssetId,
  TokenMetadata,
  PairInfo,
  MarketSnapshot,
  WalletActivity,
  RiskReport,
  SwapQuote,
  TransactionPreview,
  CapabilityMap,
} from './types';

/**
 * Common interface every chain adapter must implement.
 * Methods may throw `CapabilityNotSupportedError` for capabilities flagged false
 * in `getCapabilities()`.
 */
export interface IChainAdapter {
  /** Unique chain identifier this adapter serves. */
  readonly chainId: ChainId;

  /** Human-readable label e.g. "Solana Mainnet". */
  readonly label: string;

  /** Declares which optional capabilities this adapter supports. */
  getCapabilities(): CapabilityMap;

  /** Native asset balance in base units (string) for a wallet address. */
  getNativeBalance(wallet: string): Promise<string>;

  /** All token balances for a wallet. Returns array of [assetId, rawAmount, decimals]. */
  getTokenBalances(
    wallet: string,
  ): Promise<Array<{ asset: AssetId; amountRaw: string; decimals: number }>>;

  /** Token metadata. Throws if not found. */
  getTokenMetadata(asset: AssetId): Promise<TokenMetadata>;

  /** Discover recently created or active trading pairs. */
  discoverPairs(options?: { minLiquidityUsd?: number; limit?: number }): Promise<PairInfo[]>;

  /** Current market snapshot for an asset. */
  getMarketData(asset: AssetId): Promise<MarketSnapshot>;

  /** Fetch a transaction by signature/hash. */
  getTransaction(signature: string): Promise<WalletActivity | null>;

  /**
   * Simulate a transaction and return a human-readable preview.
   * Does NOT submit anything on-chain.
   */
  simulateTransaction(txBase64: string): Promise<TransactionPreview>;

  /**
   * Build a swap quote and unsigned transaction.
   * Returns the quote and the base64-encoded unsigned transaction.
   */
  buildSwap(params: {
    inputAsset: AssetId;
    outputAsset: AssetId;
    inputAmountRaw: string;
    slippageBps: number;
    walletAddress: string;
  }): Promise<{ quote: SwapQuote; txBase64: string }>;

  /** On-chain risk data for an asset (mint authority, holders, etc.). */
  getRiskData(asset: AssetId): Promise<RiskReport>;
}

/** Thrown when a capability is called but flagged false in getCapabilities(). */
export class CapabilityNotSupportedError extends Error {
  constructor(chainId: ChainId, capability: keyof CapabilityMap) {
    super(`Chain "${chainId}" does not support capability "${capability}"`);
    this.name = 'CapabilityNotSupportedError';
  }
}

/** General adapter error — wraps RPC, network, and provider failures. */
export class ChainAdapterError extends Error {
  constructor(message: string, cause?: unknown) {
    super(message);
    this.name = 'ChainAdapterError';
    if (cause !== undefined) {
      (this as any).cause = cause;
    }
  }
}

/** Thrown when a circuit breaker is open and the call is rejected immediately. */
export class CircuitOpenError extends ChainAdapterError {
  constructor(message = 'Circuit breaker is open — too many recent failures') {
    super(message);
    this.name = 'CircuitOpenError';
  }
}
