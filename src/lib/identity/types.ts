/**
 * Identity types for GEM HUNTER linked-wallet identity model.
 *
 * Design principles:
 * - No private keys, seed phrases, or signing material in any of these types.
 * - Wallet identifiers are always chain-qualified (namespace:chainId:address).
 * - One GEM HUNTER identity may link many wallets; one wallet belongs to at
 *   most one identity.
 * - Link/unlink operations use signed challenges binding domain, identity,
 *   wallet, nonce, expiry, scopes, and action.
 *
 * Safe to import from both server and client code.
 * Keep this file free of server-only imports.
 */

import type { ChainNamespace } from '../chain/types';

// Re-export so callers only need to import from identity/types
export type { ChainNamespace };

// ─── Wallet identifier ────────────────────────────────────────────────────────

/**
 * A chain-qualified wallet identifier.
 * Format when serialized: `<namespace>:<chainId>:<address>`
 * Examples:
 *   solana:mainnet-beta:ABC123...
 *   evm:1:0xABCDEF...
 */
export interface WalletIdentifier {
  /** Chain namespace — 'solana' | 'evm' | 'sui' | 'ton' */
  namespace: ChainNamespace;
  /** Chain ID within the namespace — e.g. 'mainnet-beta', '1', 'mainnet' */
  chainId: string;
  /** Wallet address in the native format for the chain */
  address: string;
}

/**
 * Serialize a WalletIdentifier to its canonical string form.
 * Format: `namespace:chainId:address`
 *
 * @example
 * formatWalletId({ namespace: 'solana', chainId: 'mainnet-beta', address: 'ABC...' })
 * // → 'solana:mainnet-beta:ABC...'
 *
 * @example
 * formatWalletId({ namespace: 'evm', chainId: '1', address: '0xABC...' })
 * // → 'evm:1:0xABC...'
 */
export function formatWalletId(w: WalletIdentifier): string {
  return `${w.namespace}:${w.chainId}:${w.address}`;
}

/**
 * Parse a serialized wallet ID string back into a WalletIdentifier.
 * Returns null if the string is not in the expected format.
 */
export function parseWalletId(id: string): WalletIdentifier | null {
  // Format: namespace:chainId:address — address itself may contain colons (unlikely but safe)
  const firstColon = id.indexOf(':');
  if (firstColon < 0) return null;
  const secondColon = id.indexOf(':', firstColon + 1);
  if (secondColon < 0) return null;

  const namespace = id.slice(0, firstColon) as ChainNamespace;
  const chainId = id.slice(firstColon + 1, secondColon);
  const address = id.slice(secondColon + 1);

  if (!namespace || !chainId || !address) return null;

  return { namespace, chainId, address };
}

// ─── GEM HUNTER Identity ──────────────────────────────────────────────────────

/**
 * A single GEM HUNTER identity that may link multiple chain wallets.
 *
 * This is the logical user, not any single wallet.
 * All wallets linked to this identity share the same membership and global quota.
 */
export interface GemHunterIdentity {
  /** Opaque UUID, stable across wallet links/unlinks. */
  id: string;
  /** All wallets linked to this identity. At least one must be present. */
  wallets: WalletIdentifier[];
  /** Unix ms timestamp when this identity was first created. */
  createdAt: number;
  /**
   * The primary wallet for display and signing purposes.
   * Must be one of the entries in `wallets`.
   */
  primaryWallet: WalletIdentifier;
}

// ─── Wallet link/unlink challenge ─────────────────────────────────────────────

/**
 * A challenge issued before a wallet link or unlink operation.
 *
 * The user's wallet must sign this challenge to prove ownership.
 * For Solana: sign the `message` bytes with signMessage.
 * For EVM: format as SIWE/EIP-4361 and sign with personal_sign (EIP-191).
 *
 * Security properties:
 * - `nonce` prevents replay of the same signed message.
 * - `expiresAt` limits the replay window (default 300 s).
 * - `domain` + `origin` bind the challenge to this specific deployment, preventing
 *   phishing sites from reusing a legitimate challenge.
 * - `walletId` binds the challenge to the specific wallet being linked/unlinked,
 *   preventing substitution attacks.
 * - `identityId` binds to the specific identity, preventing linking to a different user.
 * - `action` distinguishes link from unlink so a link challenge cannot be repurposed.
 */
export interface WalletLinkChallenge {
  /** Domain of the application (e.g. 'gemhunter.app') */
  domain: string;
  /** Full origin URL (e.g. 'https://gemhunter.app') */
  origin: string;
  /** The GEM HUNTER identity this operation targets */
  identityId: string;
  /** Formatted wallet identifier (namespace:chainId:address) */
  walletId: string;
  /** 32 hex chars (16 random bytes), unique per challenge */
  nonce: string;
  /** ISO 8601 timestamp when the challenge was issued */
  issuedAt: string;
  /** ISO 8601 timestamp when the challenge expires (issuedAt + 300 s) */
  expiresAt: string;
  /** 'link' to add this wallet to the identity; 'unlink' to remove it */
  action: 'link' | 'unlink';
  /**
   * Requested permission scopes for this link.
   * Example: ['quota:read', 'quota:consume', 'membership:read']
   */
  scopes: string[];
}
