import type { IChainAdapter } from '../adapter';
import type {
  ChainId, AssetId, TokenMetadata, PairInfo, MarketSnapshot,
  WalletActivity, RiskReport, SwapQuote, TransactionPreview, CapabilityMap,
} from '../types';

export class UnsupportedCapabilityError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'UnsupportedCapabilityError';
  }
}

/**
 * EVM chain adapter stub — all methods throw UnsupportedCapabilityError.
 * Full implementation planned in Phase 05 using viem.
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
      getNativeBalance:    false,
      getTokenBalances:    false,
      getTokenMetadata:    false,
      discoverPairs:       false,
      getMarketData:       false,
      getTransaction:      false,
      simulateTransaction: false,
      buildSwap:           false,
      getRiskData:         false,
    };
  }

  // TODO Phase 05: use viem publicClient.getBalance
  async getNativeBalance(_wallet: string): Promise<string> {
    throw new UnsupportedCapabilityError('EVM adapter not yet implemented — planned in next phase');
  }

  // TODO Phase 05: use viem multicall with ERC20 balanceOf
  async getTokenBalances(_wallet: string): Promise<Array<{ asset: AssetId; amountRaw: string; decimals: number }>> {
    throw new UnsupportedCapabilityError('EVM adapter not yet implemented — planned in next phase');
  }

  // TODO Phase 05: use viem readContract ERC20 name/symbol/decimals
  async getTokenMetadata(_asset: AssetId): Promise<TokenMetadata> {
    throw new UnsupportedCapabilityError('EVM adapter not yet implemented — planned in next phase');
  }

  // TODO Phase 05: DexScreener API filtered by EVM chainId
  async discoverPairs(_options?: { minLiquidityUsd?: number; limit?: number }): Promise<PairInfo[]> {
    throw new UnsupportedCapabilityError('EVM adapter not yet implemented — planned in next phase');
  }

  // TODO Phase 05: DexScreener API
  async getMarketData(_asset: AssetId): Promise<MarketSnapshot> {
    throw new UnsupportedCapabilityError('EVM adapter not yet implemented — planned in next phase');
  }

  // TODO Phase 05: use viem publicClient.getTransactionReceipt
  async getTransaction(_signature: string): Promise<WalletActivity | null> {
    throw new UnsupportedCapabilityError('EVM adapter not yet implemented — planned in next phase');
  }

  // TODO Phase 05: use viem simulateContract
  async simulateTransaction(_txBase64: string): Promise<TransactionPreview> {
    throw new UnsupportedCapabilityError('EVM adapter not yet implemented — planned in next phase');
  }

  // TODO Phase 05: 1inch or paraswap quote API
  async buildSwap(_params: {
    inputAsset: AssetId;
    outputAsset: AssetId;
    inputAmountRaw: string;
    slippageBps: number;
    walletAddress: string;
  }): Promise<{ quote: SwapQuote; txBase64: string }> {
    throw new UnsupportedCapabilityError('EVM adapter not yet implemented — planned in next phase');
  }

  // TODO Phase 05: on-chain ERC20 owner check
  async getRiskData(_asset: AssetId): Promise<RiskReport> {
    throw new UnsupportedCapabilityError('EVM adapter not yet implemented — planned in next phase');
  }
}

/** Factory function for EVM chain adapters. */
export function getEvmAdapter(chainId: ChainId, label: string): EvmAdapter {
  return new EvmAdapter(chainId, label);
}
