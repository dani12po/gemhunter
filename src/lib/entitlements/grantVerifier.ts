/**
 * src/lib/entitlements/grantVerifier.ts
 *
 * Signed, short-lived trial grants (P06).
 *
 * A grant is an HMAC-SHA256-signed token binding:
 *   { feature, resourceKey, identity, exp }
 * issued by POST /api/trial/consume after a trial use is atomically
 * consumed from the durable counter.
 *
 * Premium API routes verify the grant (X-Grant header) BEFORE returning
 * any premium payload — the UI is never trusted (vision doc §15).
 *
 * Stateless reuse guard: the 10-minute exp IS the guard. Re-issue within
 * the dedup window does not burn another use.
 *
 * Server-only. Never import from client components.
 */

import { createHmac, timingSafeEqual } from 'crypto';
import type { PremiumFeatureId } from './features';

const GRANT_TTL_SECONDS = 600; // 10 minutes — dedup window
const GRANT_AUDIENCE = 'gemhunter-trial';

export interface GrantPayload {
  /** Feature this grant unlocks (must match the route's gate). */
  feature: PremiumFeatureId;
  /** Resource the grant is bound to (token address or 'global'). */
  resourceKey: string;
  /** Visitor/wallet identity the grant was issued to. */
  sub: string;
  /** Audience tag (prevents cross-protocol token reuse). */
  aud: typeof GRANT_AUDIENCE;
  /** Issued at (Unix seconds). */
  iat: number;
  /** Expiry (Unix seconds). */
  exp: number;
}

function getSecret(): string {
  const secret = process.env.SUBSCRIPTION_VERIFIER_SECRET;
  if (!secret) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('SUBSCRIPTION_VERIFIER_SECRET is not set');
    }
    // Development fallback — deterministic so grants verify within one process.
    return 'dev-only-trial-grant-secret-do-not-use-in-prod';
  }
  return secret;
}

function b64url(buf: Buffer): string {
  return buf.toString('base64url');
}

/**
 * Create a signed grant token for a consumed trial use.
 * TTL: 10 minutes (GRANT_TTL_SECONDS).
 */
export function createGrant(
  feature: PremiumFeatureId,
  resourceKey: string,
  sub: string,
): { token: string; expiresAt: number } {
  const now = Math.floor(Date.now() / 1000);
  const payload: GrantPayload = {
    feature,
    resourceKey,
    sub,
    aud: GRANT_AUDIENCE,
    iat: now,
    exp: now + GRANT_TTL_SECONDS,
  };
  const encoded = b64url(Buffer.from(JSON.stringify(payload), 'utf-8'));
  const sig = createHmac('sha256', getSecret()).update(encoded).digest('base64url');
  return { token: `${encoded}.${sig}`, expiresAt: payload.exp };
}

/**
 * Verify a grant token for a feature (and optionally a resource).
 * Returns true only when: HMAC valid, not expired, feature matches,
 * and (when given) resourceKey matches.
 *
 * Stateless: expiry is the reuse guard — a replayed-but-unexpired grant
 * is legitimate (it is the same use).
 */
export function verifyGrant(
  grantToken: string,
  feature: PremiumFeatureId,
  resourceKey?: string,
): boolean {
  try {
    const dot = grantToken.lastIndexOf('.');
    if (dot <= 0) return false;
    const encoded = grantToken.slice(0, dot);
    const sig = grantToken.slice(dot + 1);

    const expected = createHmac('sha256', getSecret()).update(encoded).digest('base64url');
    const sigBuf = Buffer.from(sig, 'utf-8');
    const expBuf = Buffer.from(expected, 'utf-8');
    if (sigBuf.length !== expBuf.length || !timingSafeEqual(sigBuf, expBuf)) return false;

    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf-8')) as Partial<GrantPayload>;

    if (payload.aud !== GRANT_AUDIENCE) return false;
    if (payload.feature !== feature) return false;
    if (typeof payload.exp !== 'number') return false;
    if (payload.exp <= Math.floor(Date.now() / 1000)) return false;
    if (resourceKey !== undefined && payload.resourceKey !== resourceKey) return false;
    if (typeof payload.resourceKey !== 'string' || typeof payload.sub !== 'string') return false;

    return true;
  } catch {
    return false;
  }
}

/** Decode a grant (for logging/expiry display). Returns null when invalid. */
export function decodeGrant(grantToken: string): GrantPayload | null {
  try {
    const dot = grantToken.lastIndexOf('.');
    if (dot <= 0) return null;
    return JSON.parse(Buffer.from(grantToken.slice(0, dot), 'base64url').toString('utf-8')) as GrantPayload;
  } catch {
    return null;
  }
}
