/**
 * Server-side Jupiter fee helpers (R4: no network calls, pure math).
 *
 * ATA derivation uses getAssociatedTokenAddressSync — a pure public-key
 * derivation that never touches the network or signs anything.
 *
 * PLATFORM_FEE_BPS  — server-only env var (default 50 = 0.5 %)
 * NEXT_PUBLIC_PLATFORM_FEE_WALLET — fee collector wallet (base58)
 */

import { getAssociatedTokenAddressSync } from '@solana/spl-token';
import { PublicKey } from '@solana/web3.js';

// ─── Fee-enabled output mints ─────────────────────────────────────────────────

export const FEE_ENABLED_MINTS: ReadonlySet<string> = new Set([
  'So11111111111111111111111111111111111111112',  // wSOL
  'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v', // USDC
  'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB',  // USDT
]);

// ─── ATA derivation ───────────────────────────────────────────────────────────

/**
 * Derives the Associated Token Account address for `feeMint` owned by `feeWallet`.
 * Returns `null` if either address is invalid or the wallet is off-curve.
 */
export function deriveFeeAccount(feeMint: string, feeWallet: string): string | null {
  try {
    const mintPubkey = new PublicKey(feeMint);
    const walletPubkey = new PublicKey(feeWallet);
    const ata = getAssociatedTokenAddressSync(mintPubkey, walletPubkey);
    return ata.toBase58();
  } catch {
    return null;
  }
}

// ─── Fee params ───────────────────────────────────────────────────────────────

type FeeEnabled = { feeAccount: string; platformFeeBps: number };
type FeeDisabled = { feesApplied: false };

/**
 * Returns fee parameters to inject into an upstream Jupiter request.
 *
 * Rules:
 * - outputMint must be in FEE_ENABLED_MINTS
 * - NEXT_PUBLIC_PLATFORM_FEE_WALLET must be set
 * - Derived PLATFORM_FEE_BPS must be 1–1000 (capped to 1000)
 * - Any failure → feesApplied: false (no fee injected)
 */
export function getFeeParamsForMint(outputMint: string): FeeEnabled | FeeDisabled {
  if (!FEE_ENABLED_MINTS.has(outputMint)) {
    return { feesApplied: false };
  }

  const feeWallet = process.env.NEXT_PUBLIC_PLATFORM_FEE_WALLET ?? '';
  if (!feeWallet) {
    return { feesApplied: false };
  }

  const rawBps = parseInt(process.env.PLATFORM_FEE_BPS ?? '50', 10);
  const platformFeeBps = Number.isFinite(rawBps) ? rawBps : 50;
  if (platformFeeBps <= 0 || platformFeeBps > 1000) {
    return { feesApplied: false };
  }

  const feeAccount = deriveFeeAccount(outputMint, feeWallet);
  if (!feeAccount) {
    return { feesApplied: false };
  }

  return { feeAccount, platformFeeBps };
}
