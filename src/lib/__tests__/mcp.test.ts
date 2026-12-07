import { describe, it, expect, beforeEach } from 'vitest';
import { McpQuotaManager, _resetMcpQuota } from '../mcp/quota';
import { verifyMcpAuth } from '../mcp/auth';
import { createEntitlementProof } from '../subscription/verifier';
import { sanitizeMcpOutput } from '../mcp/sanitizer';
import { getCatalogueEntry, MCP_CATALOGUE } from '../mcp/catalogue';
import type { AiPlan } from '../ai/types';

// ─── Suite 1: McpQuotaManager ─────────────────────────────────────────────────

describe('McpQuotaManager', () => {
  const manager = new McpQuotaManager();

  beforeEach(() => {
    _resetMcpQuota();
  });

  it('free plan allows 10 MCP calls then rejects 11th', () => {
    const wallet = 'wallet-free-1';
    const plan: AiPlan = 'free';

    // Consume 10 × cost-1 calls
    for (let i = 0; i < 10; i++) {
      const result = manager.check(wallet, plan, 1);
      expect(result.allowed).toBe(true);
      manager.consume(wallet, plan, 1);
    }

    // 11th should be rejected
    const rejected = manager.check(wallet, plan, 1);
    expect(rejected.allowed).toBe(false);
    expect(rejected.remaining).toBe(0);
  });

  it('elite plan allows 5000 calls then rejects 5001st', () => {
    const wallet = 'wallet-elite-1';
    const plan: AiPlan = 'elite';

    // Consume 5000 × cost-1 calls via getStatus+consume in batches
    for (let i = 0; i < 5000; i++) {
      manager.consume(wallet, plan, 1);
    }
    const status = manager.getStatus(wallet, plan);
    expect(status.remaining).toBe(0);

    const rejected = manager.check(wallet, plan, 1);
    expect(rejected.allowed).toBe(false);
  });

  it('quota resets after _resetMcpQuota()', () => {
    const wallet = 'wallet-reset-1';
    const plan: AiPlan = 'free';

    // Exhaust free quota
    for (let i = 0; i < 10; i++) {
      manager.consume(wallet, plan, 1);
    }
    expect(manager.check(wallet, plan, 1).allowed).toBe(false);

    _resetMcpQuota();

    expect(manager.check(wallet, plan, 1).allowed).toBe(true);
  });

  it('check with cost > remaining fails', () => {
    const wallet = 'wallet-cost-1';
    const plan: AiPlan = 'free';

    // Use 8 of 10 quota units
    manager.consume(wallet, plan, 8);

    // Cost 5 should fail (8 + 5 = 13 > 10)
    const result = manager.check(wallet, plan, 5);
    expect(result.allowed).toBe(false);
  });

  it('getStatus returns correct remaining', () => {
    const wallet = 'wallet-status-1';
    const plan: AiPlan = 'free';

    manager.consume(wallet, plan, 3);
    const status = manager.getStatus(wallet, plan);
    expect(status.remaining).toBe(7);
    expect(status.limit).toBe(10);
  });
});

// ─── Suite 2: verifyMcpAuth ───────────────────────────────────────────────────

describe('verifyMcpAuth', () => {
  const TEST_SECRET = 'test-secret-32chars-xxxxxxxxxxxxxxxxx';

  beforeEach(() => {
    process.env.SUBSCRIPTION_VERIFIER_SECRET = TEST_SECRET;
  });

  it('returns null for empty string token', () => {
    expect(verifyMcpAuth('')).toBeNull();
  });

  it('returns null for malformed token', () => {
    expect(verifyMcpAuth('notavalidtoken')).toBeNull();
  });

  it('returns EntitlementResult for valid proof', () => {
    const proof = createEntitlementProof({
      plan: 'pro',
      expiryTs: 0,
      isActive: true,
      source: 'onchain',
      verifiedAt: Math.floor(Date.now() / 1000),
    });
    const result = verifyMcpAuth(proof);
    expect(result).not.toBeNull();
    expect(result?.plan).toBe('pro');
    expect(result?.isActive).toBe(true);
  });

  it('returns null for expired proof', () => {
    // createEntitlementProof uses issuedAt = Math.floor(Date.now()/1000)
    // We need to craft a proof with issuedAt 10 minutes in the past.
    // We build it manually with the same HMAC format.
    const { createHmac } = require('crypto') as typeof import('crypto');
    const secret = TEST_SECRET;
    const issuedAt = Math.floor(Date.now() / 1000) - 700; // 700s ago > 300s TTL
    const payload = JSON.stringify({
      plan: 'pro',
      expiryTs: 0,
      isActive: true,
      source: 'onchain',
      verifiedAt: issuedAt,
      issuedAt,
    });
    const encoded = Buffer.from(payload).toString('base64url');
    const sig = createHmac('sha256', secret).update(encoded).digest('hex');
    const expiredProof = `${encoded}.${sig}`;

    expect(verifyMcpAuth(expiredProof)).toBeNull();
  });
});

// ─── Suite 3: sanitizeMcpOutput ───────────────────────────────────────────────

describe('sanitizeMcpOutput', () => {
  it('sanitizes string values in nested object', () => {
    const result = sanitizeMcpOutput({ name: '<script>evil</script>' }) as Record<string, string>;
    expect(result.name).not.toContain('<script>');
    expect(result.name).not.toContain('</script>');
  });

  it('sanitizes strings in arrays', () => {
    const result = sanitizeMcpOutput(['<b>bold</b>']) as string[];
    expect(result[0]).not.toContain('<b>');
    expect(result[0]).not.toContain('</b>');
  });

  it('leaves numbers and booleans unchanged', () => {
    const result = sanitizeMcpOutput({ count: 42, active: true }) as Record<string, unknown>;
    expect(result.count).toBe(42);
    expect(result.active).toBe(true);
  });

  it('limits recursion depth to 10 levels without stack overflow', () => {
    // Build a 12-level nested object
    type Nested = { value: string; child?: Nested };
    let nested: Nested = { value: '<script>deep</script>' };
    for (let i = 0; i < 12; i++) {
      nested = { value: `<b>level ${i}</b>`, child: nested };
    }
    // Should not throw
    expect(() => sanitizeMcpOutput(nested)).not.toThrow();
    const result = sanitizeMcpOutput(nested);
    expect(result).toBeDefined();
  });
});

// ─── Suite 4: MCP catalogue ───────────────────────────────────────────────────

describe('MCP catalogue', () => {
  it('getCatalogueEntry returns definition for known tool', () => {
    const entry = getCatalogueEntry('chains.list_supported');
    expect(entry).toBeDefined();
    expect(entry?.name).toBe('chains.list_supported');
    expect(entry?.minPlan).toBe('free');
    expect(entry?.supported).toBe(true);
  });

  it('getCatalogueEntry returns undefined for unknown tool', () => {
    const entry = getCatalogueEntry('unknown.tool' as Parameters<typeof getCatalogueEntry>[0]);
    expect(entry).toBeUndefined();
  });

  it('all supported tools have sideEffects: false', () => {
    const supportedTools = MCP_CATALOGUE.filter(t => t.supported);
    expect(supportedTools.length).toBeGreaterThan(0);
    expect(supportedTools.every(t => !t.sideEffects)).toBe(true);
  });

  it('swap tools require at least pro plan', () => {
    const planOrder: AiPlan[] = ['free', 'starter', 'pro', 'elite'];
    const swapTools = MCP_CATALOGUE.filter(t => t.name.startsWith('swap.'));
    expect(swapTools.length).toBeGreaterThan(0);
    for (const t of swapTools) {
      expect(planOrder.indexOf(t.minPlan)).toBeGreaterThanOrEqual(planOrder.indexOf('pro'));
    }
  });
});
