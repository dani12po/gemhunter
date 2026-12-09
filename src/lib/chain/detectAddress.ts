/**
 * src/lib/chain/detectAddress.ts
 *
 * Address namespace detection for multi-chain boundary enforcement (GH-A05).
 *
 * Returns the chain namespace of an address string without performing
 * any RPC call or external lookup. Used to gate requests before they
 * reach chain-specific adapters, so that unsupported chains receive a
 * clear 422 CHAIN_NOT_SUPPORTED rather than a confusing 400/404.
 */

export type AddressNamespace = 'evm' | 'solana' | 'unknown';

// EVM: exactly 0x + 40 hex chars (case-insensitive)
const EVM_RE = /^0x[0-9a-fA-F]{40}$/;

// Solana: base58 character set, 32–44 chars, no 0x prefix
// Base58 alphabet: 123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz
// Excludes: 0 O I l
const SOLANA_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

/**
 * Detect the chain namespace of an address string.
 *
 * - 'evm'    → matches /^0x[0-9a-fA-F]{40}$/
 * - 'solana' → matches /^[1-9A-HJ-NP-Za-km-z]{32,44}$/ (no 0x prefix)
 * - 'unknown'→ matches neither
 *
 * This function is intentionally synchronous and pure — it performs no I/O.
 */
export function detectAddressNamespace(address: string): AddressNamespace {
  if (EVM_RE.test(address)) return 'evm';
  if (SOLANA_RE.test(address)) return 'solana';
  return 'unknown';
}
