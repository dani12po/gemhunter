// MCP authentication helpers — server-only module.
// Nonces are in-memory only (not durable across restarts).
// 5-minute TTL is acceptable because tokens are short-lived by design.

import { randomBytes } from 'crypto';
import { ed25519 } from '@noble/curves/ed25519';
import bs58 from 'bs58';
import { verifyProof } from '../subscription/verifier';
import type { VerifiedEntitlement } from '../subscription/verifier';

// ─── Entitlement proof verification ─────────────────────────────────────────

/**
 * Verify a wallet-bound entitlement proof token.
 * Returns the VerifiedEntitlement (including `sub` = the signing wallet) if
 * valid and active; null otherwise.
 */
export function verifyMcpAuth(token: string): VerifiedEntitlement | null {
  if (!token) return null;
  const result = verifyProof(token);
  if (!result || !result.isActive) return null;
  return result;
}

// ─── Nonce challenge/response ────────────────────────────────────────────────

const NONCE_TTL_MS = 5 * 60 * 1000; // 5 minutes

interface NonceEntry {
  nonce: string;
  expiresAt: number;
}

// Keyed by wallet address. One active nonce per wallet at a time.
const nonceStore = new Map<string, NonceEntry>();

function pruneNonces(): void {
  const now = Date.now();
  for (const [key, entry] of nonceStore.entries()) {
    if (now > entry.expiresAt) nonceStore.delete(key);
  }
}

/**
 * Generate a one-time 32-byte hex nonce for a wallet address.
 * Replaces any previously issued (un-consumed) nonce for that wallet.
 */
export function generateNonce(walletAddress: string): { nonce: string; expiresAt: number } {
  pruneNonces();
  const nonce = randomBytes(32).toString('hex');
  const expiresAt = Date.now() + NONCE_TTL_MS;
  nonceStore.set(walletAddress, { nonce, expiresAt });
  return { nonce, expiresAt };
}

/**
 * Verify that `signature` is a valid Ed25519 signature of `nonce`
 * made by the private key corresponding to `walletAddress`.
 *
 * - Nonce must match the stored nonce for `walletAddress`.
 * - Nonce must not be expired.
 * - Nonce is consumed (removed) on first successful verification (replay protection).
 * - Returns false on any error or mismatch.
 */
export function verifyNonceSignature(
  walletAddress: string,
  nonce: string,
  signature: string,
): boolean {
  try {
    const entry = nonceStore.get(walletAddress);
    if (!entry) return false;
    if (Date.now() > entry.expiresAt) {
      nonceStore.delete(walletAddress);
      return false;
    }
    if (entry.nonce !== nonce) return false;

    // Decode base58 public key
    const pubKeyBytes = bs58.decode(walletAddress);

    // Message: UTF-8 bytes of the nonce string
    const msgBytes = new TextEncoder().encode(nonce);

    // Signature: hex string → Uint8Array
    const sigBytes = Uint8Array.from(Buffer.from(signature, 'hex'));

    const valid = ed25519.verify(sigBytes, msgBytes, pubKeyBytes);
    if (valid) {
      nonceStore.delete(walletAddress); // one-time use
    }
    return valid;
  } catch {
    return false;
  }
}
