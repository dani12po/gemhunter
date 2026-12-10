/**
 * Provider registry — the single source of truth for which providers exist,
 * their capabilities, and their configuration.
 *
 * ZERO-COST-FIRST: all registered providers here are free-public or
 * free-with-key. No paid provider is registered as required.
 *
 * To add a new provider:
 * 1. Add its ProviderConfig here.
 * 2. Create a ProviderAdapter in src/lib/providers/adapters/.
 * 3. Register the adapter in the ProviderManager.
 */

import type { ProviderCapabilities, ProviderConfig } from './types';

// ---------------------------------------------------------------------------
// Capability presets
// ---------------------------------------------------------------------------

function noCapabilities(): ProviderCapabilities {
  return {
    marketData: false,
    tokenMetadata: false,
    pairDiscovery: false,
    onChainRisk: false,
    swapRouting: false,
    portfolioData: false,
    newsData: false,
  };
}

// ---------------------------------------------------------------------------
// Provider configs
// ---------------------------------------------------------------------------

const DEXSCREENER_CONFIG: ProviderConfig = {
  id: 'dexscreener',
  displayName: 'DexScreener API',
  domains: ['market', 'token'],
  chainCoverage: ['solana', 'evm', 'sui', 'ton'],
  capabilities: {
    ...noCapabilities(),
    marketData: true,
    tokenMetadata: true,
    pairDiscovery: true,
  },
  pricingClass: 'free-public',
  authType: 'none',
  rateLimit: { requestsPerMinute: 300 },
  timeoutMs: 8_000,
  defaultStaleAfterMs: 60_000,
  licenseClass: 'public',
  docsUrl: 'https://docs.dexscreener.com',
  termsUrl: 'https://dexscreener.com/terms',
};

const SOLANA_RPC_CONFIG: ProviderConfig = {
  id: 'solana-rpc',
  displayName: 'Solana RPC',
  domains: ['chain', 'token', 'risk'],
  chainCoverage: ['solana'],
  capabilities: {
    ...noCapabilities(),
    tokenMetadata: true,
    onChainRisk: true,
    portfolioData: true,
  },
  pricingClass: 'free-with-key',
  // A public endpoint exists (no key required) but higher quota needs a key
  authType: 'optional-key',
  timeoutMs: 10_000,
  defaultStaleAfterMs: 300_000, // 5 minutes — on-chain data changes less frequently
  licenseClass: 'public',
  docsUrl: 'https://docs.solana.com/api',
};

const JUPITER_CONFIG: ProviderConfig = {
  id: 'jupiter',
  displayName: 'Jupiter Aggregator',
  domains: ['market', 'swap'],
  chainCoverage: ['solana'],
  capabilities: {
    ...noCapabilities(),
    marketData: true,
    swapRouting: true,
  },
  pricingClass: 'free-with-key',
  authType: 'optional-key',
  rateLimit: { requestsPerMinute: 60 },
  timeoutMs: 10_000,
  defaultStaleAfterMs: 30_000,
  licenseClass: 'public',
  docsUrl: 'https://station.jup.ag/docs',
};

const RAYDIUM_CONFIG: ProviderConfig = {
  id: 'raydium',
  displayName: 'Raydium API',
  domains: ['market', 'swap'],
  chainCoverage: ['solana'],
  capabilities: {
    ...noCapabilities(),
    marketData: true,
    pairDiscovery: true,
    swapRouting: true,
  },
  pricingClass: 'free-public',
  authType: 'none',
  rateLimit: { requestsPerMinute: 60 },
  timeoutMs: 10_000,
  defaultStaleAfterMs: 60_000,
  licenseClass: 'public',
  docsUrl: 'https://docs.raydium.io',
};

const GECKOTERMINAL_CONFIG: ProviderConfig = {
  id: 'geckoterminal',
  displayName: 'GeckoTerminal API',
  domains: ['market', 'ohlcv'],
  chainCoverage: ['solana'],
  capabilities: {
    ...noCapabilities(),
    marketData: true,
  },
  pricingClass: 'free-public',
  authType: 'none',
  rateLimit: { requestsPerMinute: 30 },
  timeoutMs: 8_000,
  defaultStaleAfterMs: 60_000,
  licenseClass: 'public',
  docsUrl: 'https://www.geckoterminal.com/dex-api',
  termsUrl: 'https://www.geckoterminal.com/terms',
};

// ---------------------------------------------------------------------------
// Registry map
// ---------------------------------------------------------------------------

const REGISTRY = new Map<string, ProviderConfig>([
  [DEXSCREENER_CONFIG.id, DEXSCREENER_CONFIG],
  [SOLANA_RPC_CONFIG.id, SOLANA_RPC_CONFIG],
  [JUPITER_CONFIG.id, JUPITER_CONFIG],
  [RAYDIUM_CONFIG.id, RAYDIUM_CONFIG],
  [GECKOTERMINAL_CONFIG.id, GECKOTERMINAL_CONFIG],
]);

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/** Look up a registered provider by its stable ID. Returns undefined if not found. */
export function getProvider(id: string): ProviderConfig | undefined {
  return REGISTRY.get(id);
}

/** All registered providers. */
export function listProviders(): ProviderConfig[] {
  return [...REGISTRY.values()];
}

/**
 * Returns providers that support a given capability.
 * @param capability - key of ProviderCapabilities
 */
export function getProvidersByCapability(
  capability: keyof ProviderCapabilities,
): ProviderConfig[] {
  return listProviders().filter((p) => p.capabilities[capability]);
}

/**
 * Returns the estimatedCostClass for a provider based on its pricingClass config.
 * This is a best-effort label — actual cost depends on usage volume.
 */
export function estimatedCostClass(
  pricingClass: ProviderConfig['pricingClass'],
): 'free' | 'low' | 'medium' | 'high' | 'unknown' {
  switch (pricingClass) {
    case 'free-public':
      return 'free';
    case 'free-with-key':
      return 'free';
    case 'paid':
      return 'medium';
    case 'unknown':
      return 'unknown';
  }
}
