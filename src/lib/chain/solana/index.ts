import type { IChainAdapter } from '../adapter';
import { CapabilityNotSupportedError } from '../adapter';
import type {
  ChainId, AssetId, TokenMetadata, PairInfo, MarketSnapshot,
  WalletActivity, RiskReport, SwapQuote, TransactionPreview, CapabilityMap,
} from '../types';
import { CHAIN_IDS } from '../types';

/**
 * SolanaAdapter — stub implementing IChainAdapter for Solana.
 * Phase 02: structure only. Full implementation in Phase 04 (MULTICHAIN_ENGINES).
 *
 * Migration note: existing Raydium/Jupiter/scanner logic will be refactored
 * to call through this adapter interface instead of calling providers directly.
 */
export class SolanaAdapter implements IChainAdapter {
  readonly chainId: ChainId;
  readonly label: string;

  constructor(network: 'mainnet-beta' | 'devnet' = 'devnet') {
    this.chainId = network === 'mainnet-beta' ? CHAIN_IDS.SOLANA_MAINNET : CHAIN_IDS.SOLANA_DEVNET;
    this.label = `Solana ${network}`;
  }

  getCapabilities(): CapabilityMap {
    return {
      getNativeBalance:    true,
      getTokenBalances:    true,
      getTokenMetadata:    true,
      discoverPairs:       true,
      getMarketData:       true,
      getTransaction:      true,
      simulateTransaction: true,
      buildSwap:           true,
      getRiskData:         true,
    };
  }

  async getNativeBalance(_wallet: string): Promise<string> {
    // TODO Phase 04: implement via @solana/web3.js connection.getBalance
    throw new Error('SolanaAdapter.getNativeBalance: not yet implemented');
  }

  async getTokenBalances(_wallet: string): Promise<Array<{ asset: AssetId; amountRaw: string; decimals: number }>> {
    // TODO Phase 04: implement via getParsedTokenAccountsByOwner
    throw new Error('SolanaAdapter.getTokenBalances: not yet implemented');
  }

  async getTokenMetadata(_asset: AssetId): Promise<TokenMetadata> {
    // TODO Phase 04: Jupiter token list + on-chain Metaplex metadata
    throw new Error('SolanaAdapter.getTokenMetadata: not yet implemented');
  }

  async discoverPairs(_options?: { minLiquidityUsd?: number; limit?: number }): Promise<PairInfo[]> {
    // TODO Phase 04: DexScreener API + Raydium pool discovery
    throw new Error('SolanaAdapter.discoverPairs: not yet implemented');
  }

  async getMarketData(_asset: AssetId): Promise<MarketSnapshot> {
    // TODO Phase 04: DexScreener market data
    throw new Error('SolanaAdapter.getMarketData: not yet implemented');
  }

  async getTransaction(_signature: string): Promise<WalletActivity | null> {
    // TODO Phase 04: connection.getParsedTransaction
    throw new Error('SolanaAdapter.getTransaction: not yet implemented');
  }

  async simulateTransaction(_txBase64: string): Promise<TransactionPreview> {
    // TODO Phase 04: connection.simulateTransaction
    throw new Error('SolanaAdapter.simulateTransaction: not yet implemented');
  }

  async buildSwap(_params: {
    inputAsset: AssetId;
    outputAsset: AssetId;
    inputAmountRaw: string;
    slippageBps: number;
    walletAddress: string;
  }): Promise<{ quote: SwapQuote; txBase64: string }> {
    // TODO Phase 04: Jupiter swap API
    throw new Error('SolanaAdapter.buildSwap: not yet implemented');
  }

  async getRiskData(_asset: AssetId): Promise<RiskReport> {
    // TODO Phase 04: getMint + getTokenLargestAccounts + riskAnalyzer
    throw new Error('SolanaAdapter.getRiskData: not yet implemented');
  }
}

// Keep CapabilityNotSupportedError available for callers that import from this module.
export { CapabilityNotSupportedError };

/** Singleton instances — created lazily. */
let _mainnet: SolanaAdapter | null = null;
let _devnet: SolanaAdapter | null = null;

export function getSolanaAdapter(network: 'mainnet-beta' | 'devnet' = 'devnet'): SolanaAdapter {
  if (network === 'mainnet-beta') {
    if (!_mainnet) _mainnet = new SolanaAdapter('mainnet-beta');
    return _mainnet;
  }
  if (!_devnet) _devnet = new SolanaAdapter('devnet');
  return _devnet;
}
