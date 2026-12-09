import { createPublicClient, http, parseAbi } from 'viem';
import type { Chain } from 'viem';
import { mainnet, bsc, base, arbitrum, polygon, avalanche } from 'viem/chains';
import type { IChainAdapter } from '../adapter';
import { ChainAdapterError } from '../adapter';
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
} from '../types';
import { detectAddressNamespace } from '../detectAddress';

// ---------------------------------------------------------------------------
// UnsupportedCapabilityError
// ---------------------------------------------------------------------------

/** Thrown when a method is not supported by this adapter. */
export class UnsupportedCapabilityError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'UnsupportedCapabilityError';
  }
}

// ---------------------------------------------------------------------------
// RPC URL resolution — SSRF prevention: only trusted env or hardcoded fallbacks
// ---------------------------------------------------------------------------

/**
 * Map from EVM numeric chain ID to a tuple of:
 * - env var name (checked first)
 * - viem chain descriptor (for transport)
 * - fallback public RPC URL
 *
 * Free public RPC - may have rate limits, use env var for production.
 */
const EVM_RPC_CONFIG: Record<
  number,
  { envVar: string; viemChain: Chain; fallbackRpc: string }
> = {
  1: {
    envVar: 'NEXT_PUBLIC_EVM_RPC_URL_1',
    viemChain: mainnet,
    // Free public RPC - may have rate limits, use env var for production
    fallbackRpc: 'https://eth.llamarpc.com',
  },
  56: {
    envVar: 'NEXT_PUBLIC_EVM_RPC_URL_56',
    viemChain: bsc,
    // Free public RPC - may have rate limits, use env var for production
    fallbackRpc: 'https://bsc-dataseed.binance.org',
  },
  8453: {
    envVar: 'NEXT_PUBLIC_EVM_RPC_URL_8453',
    viemChain: base,
    // Free public RPC - may have rate limits, use env var for production
    fallbackRpc: 'https://mainnet.base.org',
  },
  42161: {
    envVar: 'NEXT_PUBLIC_EVM_RPC_URL_42161',
    viemChain: arbitrum,
    // Free public RPC - may have rate limits, use env var for production
    fallbackRpc: 'https://arb1.llamarpc.com',
  },
  137: {
    envVar: 'NEXT_PUBLIC_EVM_RPC_URL_137',
    viemChain: polygon,
    // Free public RPC - may have rate limits, use env var for production
    fallbackRpc: 'https://polygon-rpc.com',
  },
  43114: {
    envVar: 'NEXT_PUBLIC_EVM_RPC_URL_43114',
    viemChain: avalanche,
    // Free public RPC - may have rate limits, use env var for production
    fallbackRpc: 'https://api.avax.network/ext/bc/C/rpc',
  },
};

/**
 * Extract numeric EVM chain ID from a branded ChainId like "evm:1".
 * Returns null if the chainId is not an EVM namespace or cannot be parsed.
 */
function extractEvmNumericId(chainId: ChainId): number | null {
  const str = chainId as string;
  if (!str.startsWith('evm:')) return null;
  const num = parseInt(str.slice(4), 10);
  return isNaN(num) ? null : num;
}

/**
 * Resolve an RPC URL for a given EVM numeric chain ID.
 * Priority: env var → hardcoded fallback.
 * Throws UnsupportedCapabilityError if neither is available.
 *
 * SSRF prevention: URL is never sourced from user input.
 */
function resolveRpcUrl(numericChainId: number): string {
  const config = EVM_RPC_CONFIG[numericChainId];
  if (!config) {
    throw new UnsupportedCapabilityError(
      `No RPC configuration for EVM chain ID ${numericChainId}`,
    );
  }
  // Check env first (server-side only; NEXT_PUBLIC_ is accessible on both)
  const envUrl = process.env[config.envVar];
  if (envUrl && envUrl.trim().length > 0) {
    return envUrl.trim();
  }
  return config.fallbackRpc;
}

/**
 * Build a viem public client for the given EVM numeric chain ID.
 * Throws UnsupportedCapabilityError if the chain is not configured.
 */
function buildPublicClient(numericChainId: number) {
  const config = EVM_RPC_CONFIG[numericChainId];
  if (!config) {
    throw new UnsupportedCapabilityError(
      `No viem chain configuration for EVM chain ID ${numericChainId}`,
    );
  }
  const rpcUrl = resolveRpcUrl(numericChainId);
  return createPublicClient({
    chain: config.viemChain,
    transport: http(rpcUrl, { timeout: 15_000 }),
  });
}

// ---------------------------------------------------------------------------
// Minimal ERC-20 ABI
// ---------------------------------------------------------------------------

const ERC20_ABI = parseAbi([
  'function name() view returns (string)',
  'function symbol() view returns (string)',
  'function decimals() view returns (uint8)',
  'function totalSupply() view returns (uint256)',
]);

// ---------------------------------------------------------------------------
// EvmAdapter
// ---------------------------------------------------------------------------

/**
 * EVM chain adapter.
 * - getNativeBalance and getTokenMetadata are implemented (read-only via viem).
 * - All other methods throw UnsupportedCapabilityError.
 */
export class EvmAdapter implements IChainAdapter {
  readonly chainId: ChainId;
  readonly label: string;

  constructor(chainId: ChainId, label: string) {
    this.chainId = chainId;
    this.label = label;
  }

  getCapabilities(): CapabilityMap {
    return {
      getNativeBalance: true,  // partial — implemented via viem
      getTokenBalances: false,
      getTokenMetadata: true,  // partial — implemented via viem ERC-20 reads
      discoverPairs: false,
      getMarketData: false,
      getTransaction: false,
      simulateTransaction: false,
      buildSwap: false,
      getRiskData: false,
    };
  }

  // -------------------------------------------------------------------------
  // getNativeBalance — implemented via viem (partial: requires RPC)
  // -------------------------------------------------------------------------

  async getNativeBalance(wallet: string): Promise<string> {
    // Validate the address is an EVM address
    if (detectAddressNamespace(wallet) !== 'evm') {
      throw new ChainAdapterError(
        `getNativeBalance: address "${wallet}" is not a valid EVM address`,
      );
    }

    const numericId = extractEvmNumericId(this.chainId);
    if (numericId === null) {
      throw new UnsupportedCapabilityError(
        `getNativeBalance: chainId "${this.chainId}" is not an EVM chain`,
      );
    }

    let client: ReturnType<typeof buildPublicClient>;
    try {
      client = buildPublicClient(numericId);
    } catch (e) {
      if (e instanceof UnsupportedCapabilityError) throw e;
      throw new UnsupportedCapabilityError(`RPC not available for chain ${this.chainId}`);
    }

    try {
      const balance = await client.getBalance({ address: wallet as `0x${string}` });
      // Return as wei string (bigint → string)
      return balance.toString();
    } catch (e) {
      throw new ChainAdapterError(
        `getNativeBalance failed for ${wallet} on ${this.chainId}`,
        e,
      );
    }
  }

  // -------------------------------------------------------------------------
  // getTokenBalances — not yet implemented
  // -------------------------------------------------------------------------

  async getTokenBalances(
    _wallet: string,
  ): Promise<Array<{ asset: AssetId; amountRaw: string; decimals: number }>> {
    throw new UnsupportedCapabilityError(
      `getTokenBalances not yet implemented for EVM chains — planned`,
    );
  }

  // -------------------------------------------------------------------------
  // getTokenMetadata — implemented via viem ERC-20 reads (partial: requires RPC)
  // -------------------------------------------------------------------------

  async getTokenMetadata(asset: AssetId): Promise<TokenMetadata> {
    // Validate the token address is an EVM address
    if (detectAddressNamespace(asset.address) !== 'evm') {
      throw new ChainAdapterError(
        `getTokenMetadata: address "${asset.address}" is not a valid EVM address`,
      );
    }

    const numericId = extractEvmNumericId(this.chainId);
    if (numericId === null) {
      throw new UnsupportedCapabilityError(
        `getTokenMetadata: chainId "${this.chainId}" is not an EVM chain`,
      );
    }

    let client: ReturnType<typeof buildPublicClient>;
    try {
      client = buildPublicClient(numericId);
    } catch (e) {
      if (e instanceof UnsupportedCapabilityError) throw e;
      throw new UnsupportedCapabilityError(`RPC not available for chain ${this.chainId}`);
    }

    const contractAddress = asset.address as `0x${string}`;

    try {
      const [name, symbol, decimals, _totalSupply] = await Promise.all([
        client.readContract({
          address: contractAddress,
          abi: ERC20_ABI,
          functionName: 'name',
        }),
        client.readContract({
          address: contractAddress,
          abi: ERC20_ABI,
          functionName: 'symbol',
        }),
        client.readContract({
          address: contractAddress,
          abi: ERC20_ABI,
          functionName: 'decimals',
        }),
        client.readContract({
          address: contractAddress,
          abi: ERC20_ABI,
          functionName: 'totalSupply',
        }),
      ]);

      return {
        asset,
        name: name as string,
        symbol: symbol as string,
        decimals: decimals as number,
        source: 'on-chain',
        fetchedAt: Date.now(),
        // EVM does not expose mint/freeze authority via standard ERC-20 ABI
      };
    } catch (e) {
      throw new ChainAdapterError(
        `getTokenMetadata failed for ${asset.address} on ${this.chainId}`,
        e,
      );
    }
  }

  // -------------------------------------------------------------------------
  // All remaining methods — UnsupportedCapabilityError
  // -------------------------------------------------------------------------

  async discoverPairs(_options?: {
    minLiquidityUsd?: number;
    limit?: number;
  }): Promise<PairInfo[]> {
    throw new UnsupportedCapabilityError(
      `discoverPairs not yet implemented for EVM chains — planned`,
    );
  }

  async getMarketData(_asset: AssetId): Promise<MarketSnapshot> {
    throw new UnsupportedCapabilityError(
      `getMarketData not yet implemented for EVM chains — planned`,
    );
  }

  async getTransaction(_signature: string): Promise<WalletActivity | null> {
    throw new UnsupportedCapabilityError(
      `getTransaction not yet implemented for EVM chains — planned`,
    );
  }

  async simulateTransaction(_txBase64: string): Promise<TransactionPreview> {
    throw new UnsupportedCapabilityError(
      `simulateTransaction not yet implemented for EVM chains — planned`,
    );
  }

  async buildSwap(_params: {
    inputAsset: AssetId;
    outputAsset: AssetId;
    inputAmountRaw: string;
    slippageBps: number;
    walletAddress: string;
  }): Promise<{ quote: SwapQuote; txBase64: string }> {
    throw new UnsupportedCapabilityError(
      `buildSwap not yet implemented for EVM chains — planned`,
    );
  }

  async getRiskData(_asset: AssetId): Promise<RiskReport> {
    throw new UnsupportedCapabilityError(
      `getRiskData not yet implemented for EVM chains — planned`,
    );
  }
}

/** Factory function for EVM chain adapters. */
export function getEvmAdapter(chainId: ChainId, label: string): EvmAdapter {
  return new EvmAdapter(chainId, label);
}
