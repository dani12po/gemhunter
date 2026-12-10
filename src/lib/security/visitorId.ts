/**
 * src/lib/security/visitorId.ts
 *
 * Visitor identity layer for anonymous quota / trial tracking.
 *
 * Purpose:
 *   Provides a stable, server-generated visitor ID that is harder to forge or
 *   rotate than a plain IP address. This is ABUSE-RESISTANCE, not strong identity.
 *   A determined attacker can still create multiple identities; this only raises
 *   the bar for casual abuse (clearing cookies, VPNs without cookie clearing).
 *
 * Mechanism:
 *   1. On first visit, the server generates a random UUID.
 *   2. That UUID is HMAC-SHA-256 signed with VISITOR_COOKIE_SECRET to produce a
 *      compact token: `<uuid>.<base64url-signature>`.
 *   3. The token is stored in an httpOnly, sameSite=lax cookie named `vh_id`.
 *   4. On subsequent requests, the cookie is verified. If verification fails,
 *      a new ID is issued (the old one may be tampered).
 *
 * Fail-closed in production:
 *   If VISITOR_COOKIE_SECRET is missing in a production build, `resolveVisitorId`
 *   returns null, causing callers to fall back to the IP-hash secondary limiter.
 *   This is documented here and in DEPLOYMENT_CHECKLIST.md.
 *
 * Privacy:
 *   - The raw UUID is not logged anywhere; only the cookie token exists in the
 *     response headers.
 *   - IP addresses are never stored in this module.
 *   - Cookie lifetime: 90 days (rolling). Clearing cookies resets the identity.
 *
 * Server-only. Never import from client components.
 */

const COOKIE_NAME = 'vh_id';
const COOKIE_MAX_AGE_SECONDS = 90 * 24 * 60 * 60; // 90 days

// ─── HMAC helpers ─────────────────────────────────────────────────────────────

async function hmacKey(secret: string): Promise<CryptoKey> {
  const keyBytes = new TextEncoder().encode(secret);
  return crypto.subtle.importKey(
    'raw',
    keyBytes.buffer.slice(keyBytes.byteOffset, keyBytes.byteOffset + keyBytes.byteLength) as ArrayBuffer,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify'],
  );
}

function toBase64Url(buf: ArrayBuffer): string {
  return Buffer.from(buf)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

function fromBase64Url(str: string): Buffer {
  const pad = str.length % 4 === 0 ? '' : '='.repeat(4 - (str.length % 4));
  return Buffer.from((str + pad).replace(/-/g, '+').replace(/_/g, '/'), 'base64');
}

async function signVisitorId(id: string, secret: string): Promise<string> {
  const key = await hmacKey(secret);
  const data = new TextEncoder().encode(id);
  const dataBuffer = data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer;
  const sig = await crypto.subtle.sign('HMAC', key, dataBuffer);
  return `${id}.${toBase64Url(sig)}`;
}

async function verifyVisitorToken(
  token: string,
  secret: string,
): Promise<string | null> {
  const dot = token.lastIndexOf('.');
  if (dot === -1) return null;

  const id = token.slice(0, dot);
  const sigStr = token.slice(dot + 1);

  let sigBuf: Buffer;
  try {
    sigBuf = fromBase64Url(sigStr);
  } catch {
    return null;
  }

  const key = await hmacKey(secret);
  const data = new TextEncoder().encode(id);

  let valid = false;
  try {
    const sigArrayBuffer = sigBuf.buffer.slice(sigBuf.byteOffset, sigBuf.byteOffset + sigBuf.byteLength) as ArrayBuffer;
    const dataArrayBuffer = data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer;
    valid = await crypto.subtle.verify('HMAC', key, sigArrayBuffer, dataArrayBuffer);
  } catch {
    return null;
  }

  return valid ? id : null;
}

// ─── Public API ──────────────────────────────────────────────────────────────

export interface VisitorIdResult {
  /** The visitor UUID (stable, server-assigned). */
  id: string;
  /**
   * If set, include this in the response Set-Cookie header.
   * Undefined when the existing cookie was valid and no new cookie is needed.
   */
  setCookieHeader?: string;
}

/**
 * Resolve or create a visitor ID from the incoming request.
 *
 * Returns null if VISITOR_COOKIE_SECRET is missing in production —
 * callers must fall back to IP-hash as the quota key.
 *
 * @param request  The incoming Next.js / Fetch API Request.
 */
export async function resolveVisitorId(
  request: Request,
): Promise<VisitorIdResult | null> {
  const secret = process.env.VISITOR_COOKIE_SECRET;

  if (!secret) {
    if (process.env.NODE_ENV === 'production') {
      // Fail closed: without the secret we cannot issue or verify cookies.
      // Callers should use IP hash as the fallback quota key.
      return null;
    }
    // In development, generate a transient ID without signing.
    // This avoids a hard dependency on the env var during local dev.
    const devId = `dev-${crypto.randomUUID()}`;
    return { id: devId };
  }

  // Try to read and verify an existing cookie
  const cookieHeader = request.headers.get('cookie') ?? '';
  const existing = parseCookieValue(cookieHeader, COOKIE_NAME);

  if (existing) {
    const verified = await verifyVisitorToken(existing, secret);
    if (verified) {
      // Valid existing cookie — no need to set a new one
      return { id: verified };
    }
  }

  // Issue a new visitor ID
  const newId = crypto.randomUUID();
  const token = await signVisitorId(newId, secret);
  const setCookieHeader = buildSetCookie(token);

  return { id: newId, setCookieHeader };
}

/**
 * Build a Set-Cookie header value for the visitor ID cookie.
 */
function buildSetCookie(token: string): string {
  const parts = [
    `${COOKIE_NAME}=${token}`,
    `Max-Age=${COOKIE_MAX_AGE_SECONDS}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
  ];
  if (process.env.NODE_ENV === 'production') {
    parts.push('Secure');
  }
  return parts.join('; ');
}

/**
 * Parse a specific cookie from the Cookie header string.
 */
function parseCookieValue(cookieHeader: string, name: string): string | null {
  for (const part of cookieHeader.split(';')) {
    const [k, ...rest] = part.trim().split('=');
    if (k.trim() === name) {
      return rest.join('=').trim() || null;
    }
  }
  return null;
}

/**
 * Derive a coarse, non-reversible hash of an IP address for use as a
 * secondary rate-limit key. Never logs or stores the raw IP.
 *
 * The hash is salted with a process-local nonce so it cannot be reversed
 * offline using a rainbow table of common IPs.
 */
const _ipHashSalt = crypto.randomUUID();

export async function hashIp(ip: string): Promise<string> {
  const raw = new TextEncoder().encode(`${_ipHashSalt}:${ip}`);
  const data = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer;
  const digest = await crypto.subtle.digest('SHA-256', data);
  return 'iph:' + toBase64Url(digest).slice(0, 16);
}
