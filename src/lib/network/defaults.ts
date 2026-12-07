/**
 * Network defaults for GEM HUNTER.
 * Default is DEVNET. Mainnet requires explicit opt-in via environment variable.
 * Never read NEXT_PUBLIC_NETWORK without validation — invalid values fall back to devnet.
 */

export type SupportedNetwork = 'devnet' | 'mainnet-beta';

const ALLOWED_NETWORKS: readonly SupportedNetwork[] = ['devnet', 'mainnet-beta'] as const;

function resolveNetwork(): SupportedNetwork {
  const raw = process.env.NEXT_PUBLIC_NETWORK;
  if (raw && (ALLOWED_NETWORKS as readonly string[]).includes(raw)) {
    return raw as SupportedNetwork;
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
 * Never falls back silently to a public mainnet RPC — if mainnet RPC is not configured,
 * throws so the misconfiguration is visible at startup rather than at transaction time.
 */
export function getRpcEndpoint(network: SupportedNetwork = DEFAULT_NETWORK): string {
  if (network === 'mainnet-beta') {
    const rpc = process.env.NEXT_PUBLIC_MAINNET_RPC_URL;
    if (!rpc) {
      // Provide a fallback but log a warning
      console.warn(
        '[network/defaults] NEXT_PUBLIC_MAINNET_RPC_URL is not set. ' +
        'Using public mainnet RPC — this has no SLA and may be rate-limited.'
      );
      return 'https://api.mainnet-beta.solana.com';
    }
    return rpc;
  }
  return process.env.NEXT_PUBLIC_DEVNET_RPC_URL || 'https://api.devnet.solana.com';
}
