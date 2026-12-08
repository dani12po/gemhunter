/**
 * Explorer URL helpers — single source of truth for transaction and address links.
 *
 * Uses explorer.solana.com with the correct ?cluster= param for devnet.
 * Never builds hardcoded solscan.io or explorer.solana.com URLs outside this file.
 */

import type { SupportedNetwork } from './network/defaults';

/** Origin of the official Solana Explorer — the only place this literal lives. */
export const SOLANA_EXPLORER_ORIGIN = 'https://explorer.solana.com';

function clusterParam(network: SupportedNetwork): string {
  return network === 'devnet' ? '?cluster=devnet' : '';
}

/**
 * Returns a Solana Explorer URL for a transaction signature.
 * Includes ?cluster=devnet for devnet, no param for mainnet-beta.
 */
export function explorerTxUrl(signature: string, network: SupportedNetwork): string {
  return `${SOLANA_EXPLORER_ORIGIN}/tx/${signature}${clusterParam(network)}`;
}

/**
 * Returns a Solana Explorer URL for an address (wallet, token mint, program, etc).
 * Includes ?cluster=devnet for devnet, no param for mainnet-beta.
 */
export function explorerAddressUrl(address: string, network: SupportedNetwork): string {
  return `${SOLANA_EXPLORER_ORIGIN}/address/${address}${clusterParam(network)}`;
}
