/**
 * Network defaults for GEM HUNTER.
 * Default is DEVNET. Mainnet requires explicit opt-in via environment variable.
 *
 * Primary env var: NEXT_PUBLIC_SOLANA_NETWORK ('devnet' | 'mainnet-beta')
 * Deprecated: NEXT_PUBLIC_NETWORK — alias with console.warn, removed next phase.
 */

export type SupportedNetwork = 'devnet' | 'mainnet-beta';

const ALLOWED_NETWORKS: readonly SupportedNetwork[] = ['devnet', 'mainnet-beta'] as const;

function resolveNetwork(): SupportedNetwork {
  // Primary: new canonical var
  const primary = process.env.NEXT_PUBLIC_SOLANA_NETWORK;
  if (primary && (ALLOWED_NETWORKS as readonly string[]).includes(primary)) {
    return primary as SupportedNetwork;
  }

  // Deprecated fallback with warning
  const legacy = process.env.NEXT_PUBLIC_NETWORK;
  if (legacy && (ALLOWED_NETWORKS as readonly string[]).includes(legacy)) {
    console.warn(
      '[network/defaults] NEXT_PUBLIC_NETWORK is deprecated. Use NEXT_PUBLIC_SOLANA_NETWORK instead.',
    );
    return legacy as SupportedNetwork;
  }

  // Default to devnet — mainnet requires explicit, validated opt-in
  return 'devnet';
}

/** The resolved network. Defaults to 'devnet' if env is unset or invalid. */
export const DEFAULT_NETWORK: SupportedNetwork = resolveNetwork();

/** True only when the app is explicitly configured for mainnet. */
export const IS_MAINNET = DEFAULT_NETWORK === 'mainnet-beta';

/**
 * Returns the RPC endpoint for the given network.
 * For mainnet: requires NEXT_PUBLIC_SOLANA_RPC_URL (or deprecated NEXT_PUBLIC_MAINNET_RPC_URL).
 * For devnet: returns NEXT_PUBLIC_SOLANA_RPC_URL if set, else public devnet endpoint.
 * Never silently falls back to extrnode or other third-party endpoints.
 */
export function getRpcEndpoint(network: SupportedNetwork = DEFAULT_NETWORK): string {
  // Primary RPC var (network-agnostic, single source)
  const primaryRpc = process.env.NEXT_PUBLIC_SOLANA_RPC_URL;

  if (network === 'mainnet-beta') {
    if (primaryRpc) return primaryRpc;

    // Deprecated fallback with warning
    const legacyMainnetRpc = process.env.NEXT_PUBLIC_MAINNET_RPC_URL;
    if (legacyMainnetRpc) {
      console.warn(
        '[network/defaults] NEXT_PUBLIC_MAINNET_RPC_URL is deprecated. Use NEXT_PUBLIC_SOLANA_RPC_URL.',
      );
      return legacyMainnetRpc;
    }

    // Deprecated NEXT_PUBLIC_RPC_URL fallback
    const legacyRpc = process.env.NEXT_PUBLIC_RPC_URL;
    if (legacyRpc) {
      console.warn(
        '[network/defaults] NEXT_PUBLIC_RPC_URL is deprecated. Use NEXT_PUBLIC_SOLANA_RPC_URL.',
      );
      return legacyRpc;
    }

    // No RPC configured for mainnet — log warning and use public endpoint
    // A banner in the app UI should guide users to configure this
    console.warn(
      '[network/defaults] NEXT_PUBLIC_SOLANA_RPC_URL is not set for mainnet-beta. ' +
        'Using public endpoint which has no SLA. Set NEXT_PUBLIC_SOLANA_RPC_URL.',
    );
    return 'https://api.mainnet-beta.solana.com';
  }

  // Devnet
  if (primaryRpc) return primaryRpc;

  // Legacy devnet-specific var
  const legacyDevnetRpc = process.env.NEXT_PUBLIC_DEVNET_RPC_URL;
  if (legacyDevnetRpc) {
    console.warn(
      '[network/defaults] NEXT_PUBLIC_DEVNET_RPC_URL is deprecated. Use NEXT_PUBLIC_SOLANA_RPC_URL.',
    );
    return legacyDevnetRpc;
  }

  return 'https://api.devnet.solana.com';
}
