/**
 * Tests for next.config.js redirects() function.
 * Ensures all old URLs map to the correct new URLs with permanent = true.
 */
import { describe, it, expect } from 'vitest';

// Import the redirects config directly by requiring next.config.js
// next.config.js exports module.exports = nextConfig
// We call the async redirects() function directly.

interface Redirect {
  source: string;
  destination: string;
  permanent: boolean;
}

async function getRedirects(): Promise<Redirect[]> {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const config = require('../../../next.config.js') as {
    redirects?: () => Promise<Redirect[]>;
  };
  if (!config.redirects) return [];
  return config.redirects();
}

describe('next.config.js redirects()', () => {
  it('provides all 8 required redirects', async () => {
    const redirects = await getRedirects();
    expect(redirects.length).toBeGreaterThanOrEqual(8);
  });

  it('redirects /dashboard/scanner → /app/scanner (permanent)', async () => {
    const redirects = await getRedirects();
    const r = redirects.find((x) => x.source === '/dashboard/scanner');
    expect(r).toBeDefined();
    expect(r?.destination).toBe('/app/scanner');
    expect(r?.permanent).toBe(true);
  });

  it('redirects /create-token → /app/create-token (permanent)', async () => {
    const redirects = await getRedirects();
    const r = redirects.find((x) => x.source === '/create-token');
    expect(r).toBeDefined();
    expect(r?.destination).toBe('/app/create-token');
    expect(r?.permanent).toBe(true);
  });

  it('redirects /liquidity → /app/liquidity (permanent)', async () => {
    const redirects = await getRedirects();
    const r = redirects.find((x) => x.source === '/liquidity');
    expect(r).toBeDefined();
    expect(r?.destination).toBe('/app/liquidity');
    expect(r?.permanent).toBe(true);
  });

  it('redirects /burn-liquidity → /app/burn-lp (permanent)', async () => {
    const redirects = await getRedirects();
    const r = redirects.find((x) => x.source === '/burn-liquidity');
    expect(r).toBeDefined();
    expect(r?.destination).toBe('/app/burn-lp');
    expect(r?.permanent).toBe(true);
  });

  it('redirects /ai-research → /app/ai-research (permanent)', async () => {
    const redirects = await getRedirects();
    const r = redirects.find((x) => x.source === '/ai-research');
    expect(r).toBeDefined();
    expect(r?.destination).toBe('/app/ai-research');
    expect(r?.permanent).toBe(true);
  });

  it('redirects /subscription → /app/subscription (permanent)', async () => {
    const redirects = await getRedirects();
    const r = redirects.find((x) => x.source === '/subscription');
    expect(r).toBeDefined();
    expect(r?.destination).toBe('/app/subscription');
    expect(r?.permanent).toBe(true);
  });

  it('redirects /developer → /developers (permanent)', async () => {
    const redirects = await getRedirects();
    const r = redirects.find((x) => x.source === '/developer');
    expect(r).toBeDefined();
    expect(r?.destination).toBe('/developers');
    expect(r?.permanent).toBe(true);
  });

  it('redirects /settings → /app/settings (permanent)', async () => {
    const redirects = await getRedirects();
    const r = redirects.find((x) => x.source === '/settings');
    expect(r).toBeDefined();
    expect(r?.destination).toBe('/app/settings');
    expect(r?.permanent).toBe(true);
  });

  it('all redirects are permanent', async () => {
    const redirects = await getRedirects();
    redirects.forEach((r) => {
      expect(r.permanent).toBe(true);
    });
  });
});
