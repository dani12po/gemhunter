/**
 * Tests for src/lib/security/visitorId.ts
 *
 * Tests cover:
 *   - resolveVisitorId: issues new cookie on first visit
 *   - resolveVisitorId: accepts valid existing cookie (no new Set-Cookie)
 *   - resolveVisitorId: rejects tampered cookie and re-issues
 *   - resolveVisitorId: dev-mode fallback when secret is absent
 *   - hashIp: returns a stable, non-reversible hash
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { resolveVisitorId, hashIp } from '../security/visitorId';

const TEST_SECRET = 'a'.repeat(32);

function makeRequest(cookies: Record<string, string> = {}): Request {
  const cookieStr = Object.entries(cookies)
    .map(([k, v]) => `${k}=${v}`)
    .join('; ');
  return new Request('http://localhost/', {
    headers: cookieStr ? { cookie: cookieStr } : {},
  });
}

// ─── Helper to manipulate env safely (TypeScript disallows direct assignment) ─

function setEnv(key: string, value: string | undefined): void {
  if (value === undefined) {
    delete (process.env as Record<string, string | undefined>)[key];
  } else {
    (process.env as Record<string, string | undefined>)[key] = value;
  }
}

describe('resolveVisitorId', () => {
  let origSecret: string | undefined;
  let origNodeEnv: string | undefined;

  beforeEach(() => {
    origSecret = process.env.VISITOR_COOKIE_SECRET;
    origNodeEnv = process.env.NODE_ENV;
    // Set a stable secret for most tests
    setEnv('VISITOR_COOKIE_SECRET', TEST_SECRET);
    setEnv('NODE_ENV', 'test');
  });

  afterEach(() => {
    setEnv('VISITOR_COOKIE_SECRET', origSecret);
    setEnv('NODE_ENV', origNodeEnv);
  });

  it('issues a new signed cookie on first visit', async () => {
    const result = await resolveVisitorId(makeRequest());
    expect(result).not.toBeNull();
    expect(result!.id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/,
    );
    expect(result!.setCookieHeader).toBeDefined();
    expect(result!.setCookieHeader).toContain('vh_id=');
    expect(result!.setCookieHeader).toContain('HttpOnly');
    expect(result!.setCookieHeader).toContain('SameSite=Lax');
  });

  it('accepts a valid existing cookie without issuing a new one', async () => {
    // Issue a cookie
    const r1 = await resolveVisitorId(makeRequest());
    expect(r1!.setCookieHeader).toBeDefined();

    // Extract the token from the Set-Cookie header
    const token = r1!.setCookieHeader!.split(';')[0].replace('vh_id=', '');

    // Second visit with the cookie — should NOT issue a new Set-Cookie
    const r2 = await resolveVisitorId(makeRequest({ vh_id: token }));
    expect(r2).not.toBeNull();
    expect(r2!.id).toBe(r1!.id); // same identity
    expect(r2!.setCookieHeader).toBeUndefined();
  });

  it('rejects a tampered cookie and re-issues', async () => {
    const r1 = await resolveVisitorId(makeRequest());
    const token = r1!.setCookieHeader!.split(';')[0].replace('vh_id=', '');
    const tampered = token + 'x'; // corrupt the signature

    const r2 = await resolveVisitorId(makeRequest({ vh_id: tampered }));
    expect(r2).not.toBeNull();
    expect(r2!.id).not.toBe(r1!.id); // new identity
    expect(r2!.setCookieHeader).toBeDefined(); // new cookie issued
  });

  it('returns a dev-prefixed ID in development when secret is absent', async () => {
    setEnv('VISITOR_COOKIE_SECRET', undefined);
    setEnv('NODE_ENV', 'development');

    const result = await resolveVisitorId(makeRequest());
    expect(result).not.toBeNull();
    expect(result!.id).toMatch(/^dev-/);
  });

  it('returns null in production when secret is absent', async () => {
    setEnv('VISITOR_COOKIE_SECRET', undefined);
    setEnv('NODE_ENV', 'production');

    const result = await resolveVisitorId(makeRequest());
    expect(result).toBeNull();
  });
});

describe('hashIp', () => {
  it('returns a string starting with iph:', async () => {
    const h = await hashIp('127.0.0.1');
    expect(h).toMatch(/^iph:/);
  });

  it('does not contain the raw IP', async () => {
    const h = await hashIp('192.168.1.1');
    expect(h).not.toContain('192.168.1.1');
  });

  it('same IP yields the same hash within a process', async () => {
    const h1 = await hashIp('10.0.0.1');
    const h2 = await hashIp('10.0.0.1');
    expect(h1).toBe(h2);
  });

  it('different IPs yield different hashes', async () => {
    const h1 = await hashIp('10.0.0.1');
    const h2 = await hashIp('10.0.0.2');
    expect(h1).not.toBe(h2);
  });
});
