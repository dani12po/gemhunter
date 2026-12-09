import type { ChainId, CapabilityMap, ChainCapabilityMatrix, CapabilityStatus } from './types';
import { CHAIN_IDS } from './types';
import { SOLANA_EXPLORER_ORIGIN } from '../explorer';

export interface ChainRegistryEntry {
  chainId: ChainId;
  label: string;
  namespace: 'solana' | 'evm' | 'sui' | 'ton';
  nativeCurrency: { symbol: string; decimals: number };
  explorerUrl: string;
  /** Rollout phase from CHAIN_ROLLOUT.md. 1 = current, higher = future. */
  rolloutPhase: number;
  /** True when adapter is implemented and tests pass. False = planned/partial. */
  supported: boolean;
  /** Which capabilities are available. null = not yet determined. */
  capabilities: CapabilityMap | null;
  /** Operational status of this chain in the platform. */
  status: 'active' | 'planned' | 'disabled';
  /** True if pair/token discovery is supported. */
  supportsDiscover: boolean;
  /** True if swap quoting is supported. */
  supportsSwap: boolean;
  /** True if on-chain risk analysis is supported. */
  supportsRiskAnalysis: boolean;
  /** True if smart money tracking is supported. */
  supportsSmartMoney: boolean;
  /**
   * Per-capability status matrix (Phase 04).
   * null = not yet assessed.
   */
  capabilityMatrix: ChainCapabilityMatrix | null;
}

// ---------------------------------------------------------------------------
// Capability matrix presets
// ---------------------------------------------------------------------------

const SOLANA_MAINNET_MATRIX: ChainCapabilityMatrix = {
  getNativeBalance: 'active',
  getTokenBalances: 'active',
  getTokenMetadata: 'active',
  discoverPairs: 'active',
  getMarketData: 'active',
  getTransaction: 'active',
  buildSwap: 'active',
  getRiskData: 'active',
  simulateTransaction: 'active',
};

/** Solana devnet has the same code paths but DexScreener data coverage is sparse. */
const SOLANA_DEVNET_MATRIX: ChainCapabilityMatrix = {
  getNativeBalance: 'active',
  getTokenBalances: 'active',
  getTokenMetadata: 'partial', // DexScreener coverage limited on devnet
  discoverPairs: 'partial',    // DexScreener coverage limited on devnet
  getMarketData: 'partial',    // DexScreener coverage limited on devnet
  getTransaction: 'active',
  buildSwap: 'active',
  getRiskData: 'active',
  simulateTransaction: 'active',
};

/** EVM chains: getNativeBalance and getTokenMetadata are partial (read-only via viem). */
const EVM_PARTIAL_MATRIX: ChainCapabilityMatrix = {
  getNativeBalance: 'partial',   // implemented via viem, requires RPC
  getTokenBalances: 'planned',
  getTokenMetadata: 'partial',   // implemented via viem ERC-20 reads, requires RPC
  discoverPairs: 'planned',
  getMarketData: 'planned',
  getTransaction: 'planned',
  buildSwap: 'planned',
  getRiskData: 'planned',
  simulateTransaction: 'planned',
};

const ALL_PLANNED_MATRIX: ChainCapabilityMatrix = {
  getNativeBalance: 'planned',
  getTokenBalances: 'planned',
  getTokenMetadata: 'planned',
  discoverPairs: 'planned',
  getMarketData: 'planned',
  getTransaction: 'planned',
  buildSwap: 'planned',
  getRiskData: 'planned',
  simulateTransaction: 'planned',
};

// ---------------------------------------------------------------------------
// Registry
// ---------------------------------------------------------------------------

const REGISTRY: ChainRegistryEntry[] = [
  {
    chainId: CHAIN_IDS.SOLANA_MAINNET,
    label: 'Solana',
    namespace: 'solana',
    nativeCurrency: { symbol: 'SOL', decimals: 9 },
    explorerUrl: SOLANA_EXPLORER_ORIGIN,
    rolloutPhase: 1,
    supported: true,
    capabilities: {
      getNativeBalance: true,
      getTokenBalances: true,
      getTokenMetadata: true,
      discoverPairs: true,
      getMarketData: true,
      getTransaction: true,
      simulateTransaction: true,
      buildSwap: true,
      getRiskData: true,
    },
    status: 'active',
    supportsDiscover: true,
    supportsSwap: true,
    supportsRiskAnalysis: true,
    supportsSmartMoney: false,
    capabilityMatrix: SOLANA_MAINNET_MATRIX,
  },
  {
    chainId: CHAIN_IDS.SOLANA_DEVNET,
    label: 'Solana Devnet',
    namespace: 'solana',
    nativeCurrency: { symbol: 'SOL', decimals: 9 },
    explorerUrl: SOLANA_EXPLORER_ORIGIN,
    rolloutPhase: 1,
    supported: true,
    capabilities: {
      getNativeBalance: true,
      getTokenBalances: true,
      getTokenMetadata: true,
      discoverPairs: true,
      getMarketData: true,
      getTransaction: true,
      simulateTransaction: true,
      buildSwap: true,
      getRiskData: true,
    },
    status: 'active',
    supportsDiscover: true,
    supportsSwap: true,
    supportsRiskAnalysis: true,
    supportsSmartMoney: false,
    capabilityMatrix: SOLANA_DEVNET_MATRIX,
  },
  {
    chainId: CHAIN_IDS.EVM_ETHEREUM,
    label: 'Ethereum',
    namespace: 'evm',
    nativeCurrency: { symbol: 'ETH', decimals: 18 },
    explorerUrl: 'https://etherscan.io',
    rolloutPhase: 2,
    supported: false,
    capabilities: null,
    status: 'planned',
    supportsDiscover: false,
    supportsSwap: false,
    supportsRiskAnalysis: false,
    supportsSmartMoney: false,
    capabilityMatrix: EVM_PARTIAL_MATRIX,
  },
  {
    chainId: CHAIN_IDS.EVM_BNB,
    label: 'BNB Chain',
    namespace: 'evm',
    nativeCurrency: { symbol: 'BNB', decimals: 18 },
    explorerUrl: 'https://bscscan.com',
    rolloutPhase: 3,
    supported: false,
    capabilities: null,
    status: 'planned',
    supportsDiscover: false,
    supportsSwap: false,
    supportsRiskAnalysis: false,
    supportsSmartMoney: false,
    capabilityMatrix: EVM_PARTIAL_MATRIX,
  },
  {
    chainId: CHAIN_IDS.EVM_BASE,
    label: 'Base',
    namespace: 'evm',
    nativeCurrency: { symbol: 'ETH', decimals: 18 },
    explorerUrl: 'https://basescan.org',
    rolloutPhase: 4,
    supported: false,
    capabilities: null,
    status: 'planned',
    supportsDiscover: false,
    supportsSwap: false,
    supportsRiskAnalysis: false,
    supportsSmartMoney: false,
    capabilityMatrix: EVM_PARTIAL_MATRIX,
  },
  {
    chainId: CHAIN_IDS.EVM_ARBITRUM,
    label: 'Arbitrum',
    namespace: 'evm',
    nativeCurrency: { symbol: 'ETH', decimals: 18 },
    explorerUrl: 'https://arbiscan.io',
    rolloutPhase: 5,
    supported: false,
    capabilities: null,
    status: 'planned',
    supportsDiscover: false,
    supportsSwap: false,
    supportsRiskAnalysis: false,
    supportsSmartMoney: false,
    capabilityMatrix: EVM_PARTIAL_MATRIX,
  },
  {
    chainId: CHAIN_IDS.EVM_POLYGON,
    label: 'Polygon',
    namespace: 'evm',
    nativeCurrency: { symbol: 'MATIC', decimals: 18 },
    explorerUrl: 'https://polygonscan.com',
    rolloutPhase: 6,
    supported: false,
    capabilities: null,
    status: 'planned',
    supportsDiscover: false,
    supportsSwap: false,
    supportsRiskAnalysis: false,
    supportsSmartMoney: false,
    capabilityMatrix: EVM_PARTIAL_MATRIX,
  },
  {
    chainId: CHAIN_IDS.SUI_MAINNET,
    label: 'Sui',
    namespace: 'sui',
    nativeCurrency: { symbol: 'SUI', decimals: 9 },
    explorerUrl: 'https://suiscan.xyz',
    rolloutPhase: 7,
    supported: false,
    capabilities: null,
    status: 'planned',
    supportsDiscover: false,
    supportsSwap: false,
    supportsRiskAnalysis: false,
    supportsSmartMoney: false,
    capabilityMatrix: ALL_PLANNED_MATRIX,
  },
  {
    chainId: CHAIN_IDS.TON_MAINNET,
    label: 'TON',
    namespace: 'ton',
    nativeCurrency: { symbol: 'TON', decimals: 9 },
    explorerUrl: 'https://tonscan.org',
    rolloutPhase: 8,
    supported: false,
    capabilities: null,
    status: 'planned',
    supportsDiscover: false,
    supportsSwap: false,
    supportsRiskAnalysis: false,
    supportsSmartMoney: false,
    capabilityMatrix: ALL_PLANNED_MATRIX,
  },
  {
    chainId: CHAIN_IDS.AVALANCHE,
    label: 'Avalanche',
    namespace: 'evm',
    nativeCurrency: { symbol: 'AVAX', decimals: 18 },
    explorerUrl: 'https://snowtrace.io',
    rolloutPhase: 9,
    supported: false,
    capabilities: null,
    status: 'planned',
    supportsDiscover: false,
    supportsSwap: false,
    supportsRiskAnalysis: false,
    supportsSmartMoney: false,
    capabilityMatrix: ALL_PLANNED_MATRIX,
  },
];

// ---------------------------------------------------------------------------
// Lookup functions (original)
// ---------------------------------------------------------------------------

/** Look up a chain by its ChainId. Returns undefined if not in registry. */
export function getChain(id: ChainId): ChainRegistryEntry | undefined {
  return REGISTRY.find((e) => e.chainId === id);
}

/** All supported (live) chains. */
export function getSupportedChains(): ChainRegistryEntry[] {
  return REGISTRY.filter((e) => e.supported);
}

/** All chains in rollout order. */
export function getAllChains(): ChainRegistryEntry[] {
  return [...REGISTRY].sort((a, b) => a.rolloutPhase - b.rolloutPhase);
}

/**
 * Check if a chain supports a given capability.
 * Returns false for unsupported chains or chains with no capability map yet.
 */
export function chainHasCapability(id: ChainId, capability: keyof CapabilityMap): boolean {
  const entry = getChain(id);
  if (!entry || !entry.supported || !entry.capabilities) return false;
  return entry.capabilities[capability];
}

// ---------------------------------------------------------------------------
// Phase 04: capability matrix query functions
// ---------------------------------------------------------------------------

/**
 * Returns the per-capability status for a given chain.
 * Returns 'planned' if the chain or capability is not found.
 */
export function getCapabilityStatus(
  chainId: ChainId,
  capability: keyof ChainCapabilityMatrix,
): CapabilityStatus {
  const entry = getChain(chainId);
  if (!entry || !entry.capabilityMatrix) return 'planned';
  return entry.capabilityMatrix[capability];
}

/**
 * Returns all chains where a given capability meets or exceeds the minimum status.
 * Status precedence: active > partial > planned > disabled.
 *
 * minStatus='active'  → only 'active' entries
 * minStatus='partial' → 'active' and 'partial' entries
 */
export function getChainsWithCapability(
  capability: keyof ChainCapabilityMatrix,
  minStatus: 'active' | 'partial',
): ChainRegistryEntry[] {
  const accepted: Set<CapabilityStatus> =
    minStatus === 'active'
      ? new Set(['active'])
      : new Set(['active', 'partial']);

  return REGISTRY.filter((entry) => {
    if (!entry.capabilityMatrix) return false;
    return accepted.has(entry.capabilityMatrix[capability]);
  });
}
