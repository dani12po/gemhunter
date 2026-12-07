// Stateless wallet-sign-in challenge (GH-S02 fix, phase 01).
// A challenge is an HMAC-signed token that carries its own expiry — no
// server-side storage, safe across serverless instances.
// Server-only module. Never import from client components.

import { createHmac, timingSafeEqual, randomBytes } from 'crypto';
import { ed25519 } from '@noble/curves/ed25519';
import bs58 from 'bs58';

export const CHALLENGE_TTL_SECONDS = 120;
export const PROOF_AUDIENCE = 'gemhunter-mcp';

const SOLANA_ADDRESS_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

function getSecret(): string {
  const secret = process.env.SUBSCRIPTION_VERIFIER_SECRET;
  if (!secret) throw new Error('SUBSCRIPTION_VERIFIER_SECRET is not set');
  return secret;
}

/** Constant-time string comparison for equal-length ASCII strings. */
function safeEqualStr(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf-8');
  const bufB = Buffer.from(b, 'utf-8');
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

/** Canonical sign-in message — reconstructed server-side, never trusted from the client. */
export function buildChallengeMessage(
  wallet: string,
  nonce: string,
  issuedIso: string,
  expiresIso: string,
  host: string,
): string {
  return [
    'GemHunter sign-in',
    `Wallet: ${wallet}`,
    `Nonce: ${nonce}`,
    `Issued: ${issuedIso}`,
    `Expires: ${expiresIso}`,
    `Domain: ${host}`,
  ].join('\n');
}

interface ChallengePayload {
  wallet: string;
  nonce: string;
  iat: number; // Unix seconds
  exp: number; // Unix seconds
  host: string;
}

export interface Challenge {
  message: string;
  expiresAt: number; // Unix ms
  challengeToken: string;
}

/** Issue a stateless challenge for `wallet` at `host`. */
export function createChallenge(wallet: string, host: string): Challenge {
  if (!SOLANA_ADDRESS_RE.test(wallet)) {
    throw new Error('Invalid wallet address');
  }
  const nonce = randomBytes(16).toString('hex');
  const iat = Math.floor(Date.now() / 1000);
  const exp = iat + CHALLENGE_TTL_SECONDS;
  const issuedIso = new Date(iat * 1000).toISOString();
  const expiresIso = new Date(exp * 1000).toISOString();

  const message = buildChallengeMessage(wallet, nonce, issuedIso, expiresIso, host);

  const payload: ChallengePayload = { wallet, nonce, iat, exp, host };
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = createHmac('sha256', getSecret()).update(encoded).digest('base64url');
  return { message, expiresAt: exp * 1000, challengeToken: `${encoded}.${sig}` };
}

/**
 * Verify a challenge token (HMAC + expiry + wallet match) and reconstruct the
 * canonical message. Returns the message the wallet must have signed.
 */
export function verifyChallengeToken(
  wallet: string,
  challengeToken: string,
): { valid: true; message: string } | { valid: false; reason: string } {
  try {
    const dotIndex = challengeToken.lastIndexOf('.');
    if (dotIndex < 0) return { valid: false, reason: 'malformed' };
    const encoded = challengeToken.slice(0, dotIndex);
    const sig = challengeToken.slice(dotIndex + 1);

    const expectedSig = createHmac('sha256', getSecret()).update(encoded).digest('base64url');
    const sigBuf = Buffer.from(sig, 'utf-8');
    const expectedBuf = Buffer.from(expectedSig, 'utf-8');
    if (sigBuf.length !== expectedBuf.length || !timingSafeEqual(sigBuf, expectedBuf)) {
      return { valid: false, reason: 'bad_hmac' };
    }

    const payload = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf-8'),
    ) as Partial<ChallengePayload>;
    if (
      typeof payload.wallet !== 'string' ||
      typeof payload.nonce !== 'string' ||
      typeof payload.iat !== 'number' ||
      typeof payload.exp !== 'number' ||
      typeof payload.host !== 'string'
    ) {
      return { valid: false, reason: 'malformed_payload' };
    }
    if (!safeEqualStr(payload.wallet, wallet)) {
      return { valid: false, reason: 'wallet_mismatch' };
    }
    const now = Math.floor(Date.now() / 1000);
    if (payload.exp <= now) {
      return { valid: false, reason: 'expired' };
    }

    const message = buildChallengeMessage(
      payload.wallet,
      payload.nonce,
      new Date(payload.iat * 1000).toISOString(),
      new Date(payload.exp * 1000).toISOString(),
      payload.host,
    );
    return { valid: true, message };
  } catch {
    return { valid: false, reason: 'error' };
  }
}

/**
 * Verify an Ed25519 signature (base64) of `message` by the wallet `wallet` (base58).
 */
export function verifyWalletSignature(
  wallet: string,
  message: string,
  signatureBase64: string,
): boolean {
  try {
    const pubKeyBytes = bs58.decode(wallet);
    const sigBytes = Uint8Array.from(Buffer.from(signatureBase64, 'base64'));
    const msgBytes = new TextEncoder().encode(message);
    return ed25519.verify(sigBytes, msgBytes, pubKeyBytes);
  } catch {
    return false;
  }
}
