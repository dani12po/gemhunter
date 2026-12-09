/**
 * Challenge builder for wallet link/unlink operations.
 *
 * Server-only module — uses Node.js `crypto`. Never import from client
 * components or browser bundles.
 *
 * Security requirements met here:
 * - Nonce: 16 random bytes from crypto.randomBytes (not Math.random)
 * - Expiry: issuedAt + 300 seconds
 * - Domain + origin binding: included in challenge and in the signed message
 * - WalletId binding: challenge includes formatted wallet identifier
 * - IdentityId binding: challenge includes identity UUID
 * - Action binding: 'link' vs 'unlink' in challenge and signed message
 *
 * Message format is designed to be:
 * - Compatible with Solana signMessage (UTF-8 bytes)
 * - Compatible with SIWE/EIP-4361 for EVM (structured text)
 */

import { randomBytes } from 'crypto';
import type { WalletIdentifier, WalletLinkChallenge } from './types';
import { formatWalletId } from './types';

/** Default challenge expiry in seconds (5 minutes). */
const CHALLENGE_EXPIRY_SECONDS = 300;

/** Default scopes granted when linking a wallet. */
const DEFAULT_LINK_SCOPES: string[] = ['quota:read', 'quota:consume', 'membership:read'];

/** Default scopes used when unlinking a wallet. */
const DEFAULT_UNLINK_SCOPES: string[] = ['membership:read'];

/**
 * Build a challenge for linking a wallet to a GEM HUNTER identity.
 *
 * The returned challenge must be signed by the wallet's private key
 * via `signMessage` (Solana) or `personal_sign` / EIP-4361 (EVM).
 * The signature and challenge are then submitted to the link endpoint.
 *
 * @param domain  - Application domain, e.g. 'gemhunter.app'
 * @param origin  - Application origin, e.g. 'https://gemhunter.app'
 * @param identityId - UUID of the GEM HUNTER identity to link to
 * @param wallet  - The wallet being linked
 * @param scopes  - Optional permission scopes (defaults to DEFAULT_LINK_SCOPES)
 */
export function buildLinkChallenge(
  domain: string,
  origin: string,
  identityId: string,
  wallet: WalletIdentifier,
  scopes: string[] = DEFAULT_LINK_SCOPES,
): WalletLinkChallenge {
  return _buildChallenge(domain, origin, identityId, wallet, 'link', scopes);
}

/**
 * Build a challenge for unlinking a wallet from a GEM HUNTER identity.
 *
 * Same security properties as buildLinkChallenge but action='unlink'.
 * Completing this flow will revoke all sessions associated with the wallet.
 *
 * @param domain  - Application domain
 * @param origin  - Application origin
 * @param identityId - UUID of the GEM HUNTER identity
 * @param wallet  - The wallet being unlinked
 * @param scopes  - Optional permission scopes (defaults to DEFAULT_UNLINK_SCOPES)
 */
export function buildUnlinkChallenge(
  domain: string,
  origin: string,
  identityId: string,
  wallet: WalletIdentifier,
  scopes: string[] = DEFAULT_UNLINK_SCOPES,
): WalletLinkChallenge {
  return _buildChallenge(domain, origin, identityId, wallet, 'unlink', scopes);
}

/** Internal challenge factory — shared by link and unlink. */
function _buildChallenge(
  domain: string,
  origin: string,
  identityId: string,
  wallet: WalletIdentifier,
  action: 'link' | 'unlink',
  scopes: string[],
): WalletLinkChallenge {
  const nonce = randomBytes(16).toString('hex');
  const issuedAtMs = Date.now();
  const expiresAtMs = issuedAtMs + CHALLENGE_EXPIRY_SECONDS * 1000;

  return {
    domain,
    origin,
    identityId,
    walletId: formatWalletId(wallet),
    nonce,
    issuedAt: new Date(issuedAtMs).toISOString(),
    expiresAt: new Date(expiresAtMs).toISOString(),
    action,
    scopes,
  };
}

/**
 * Format a WalletLinkChallenge as a human-readable message suitable for
 * signing with either `signMessage` (Solana) or `personal_sign` (EVM).
 *
 * The format is inspired by SIWE/EIP-4361 so EVM wallets can present a
 * structured, readable message. Solana wallets receive the same UTF-8 bytes
 * and are expected to sign them without alteration.
 *
 * @example
 * formatChallengeMessage(challenge)
 * // →
 * // gemhunter.app wants you to link your wallet to your GEM HUNTER identity.
 * //
 * // URI: https://gemhunter.app
 * // Identity: <uuid>
 * // Wallet: solana:mainnet-beta:ABC...
 * // Action: link
 * // Nonce: <hex>
 * // Issued At: 2026-12-09T00:00:00.000Z
 * // Expiration Time: 2026-12-09T00:05:00.000Z
 * // Resources:
 * // - quota:read
 * // - quota:consume
 * // - membership:read
 */
export function formatChallengeMessage(c: WalletLinkChallenge): string {
  const resourceLines =
    c.scopes.length > 0 ? `Resources:\n${c.scopes.map((s) => `- ${s}`).join('\n')}` : '';

  const lines = [
    `${c.domain} wants you to ${c.action === 'link' ? 'link' : 'unlink'} your wallet with your GEM HUNTER identity.`,
    '',
    `URI: ${c.origin}`,
    `Identity: ${c.identityId}`,
    `Wallet: ${c.walletId}`,
    `Action: ${c.action}`,
    `Nonce: ${c.nonce}`,
    `Issued At: ${c.issuedAt}`,
    `Expiration Time: ${c.expiresAt}`,
  ];

  if (resourceLines) lines.push(resourceLines);

  return lines.join('\n');
}
