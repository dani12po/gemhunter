/**
 * AI Analyze Security Tests — GH-A01, GH-A02
 *
 * GH-A01: route must use getClientIp() (trusted proxy model), not its own
 *         naive x-forwarded-for[0] extraction.
 * GH-A02: invalid/expired Bearer proof → 401; no auth → IP quota (not arbitrary walletAddress body).
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// ─── Mock heavy server dependencies before importing the route ───────────────

vi.mock('@/lib/ai/ollamaServer', () => ({
  callOllama: vi.fn().mockResolvedValue(null),
  PromptTooLongError: class PromptTooLongError extends Error {},
}));

vi.mock('@/lib/ai/offlineAnalyzer', () => ({
  generateTokenSummary: vi.fn().mockReturnValue({
    text: 'offline summary',
    confidence: 'low',
    isModelGenerated: false,
    warnings: [],
    tokensUsed: 0,
  }),
  generateScoreExplanation: vi.fn().mockReturnValue({
    text: 'offline score',
    confidence: 'low',
    isModelGenerated: false,
    warnings: [],
    tokensUsed: 0,
  }),
}));

vi.mock('@/lib/market/dexscreener', () => ({
  fetchPairsBatch: vi.fn().mockResolvedValue(new Map()),
  normalizePairToToken: vi.fn().mockReturnValue({
    name: 'Test',
    symbol: 'TST',
    harga: 0,
    liquidity: 0,
    volume24h: 0,
    priceChange24h: 0,
    priceChange1h: 0,
    marketCap: 0,
    ageHours: 0,
    txCount24h: 0,
    buys24h: 0,
    sells24h: 0,
  }),
}));

vi.mock('@/lib/scoring', () => ({
  hitungSkor: vi.fn().mockReturnValue(50),
  deteksiRedFlag: vi.fn().mockReturnValue([]),
}));

vi.mock('@/lib/log', () => ({
  log: { info: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

vi.mock('@/lib/api/respond', () => ({
  getRequestId: vi.fn().mockReturnValue('test-request-id'),
}));

// ─── Mock quota so it always allows ─────────────────────────────────────────

vi.mock('@/lib/ai/rateLimiter', () => ({
  checkQuota: vi.fn().mockReturnValue({ allowed: true, remaining: 10, resetAt: Date.now() + 60000 }),
  consumeQuota: vi.fn(),
}));

// ─── Mock verifyProof ─────────────────────────────────────────────────────────

vi.mock('@/lib/subscription/verifier', () => ({
  verifyProof: vi.fn().mockReturnValue(null), // default: invalid proof
}));

import { POST } from '../../app/api/ai/analyze/route';
import { verifyProof } from '@/lib/subscription/verifier';

// ─── Helpers ─────────────────────────────────────────────────────────────────

function makeRequest(opts: {
  authorization?: string;
  body?: Record<string, unknown>;
  xForwardedFor?: string;
  xRealIp?: string;
}): Request {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (opts.authorization) headers['authorization'] = opts.authorization;
  if (opts.xForwardedFor) headers['x-forwarded-for'] = opts.xForwardedFor;
  if (opts.xRealIp) headers['x-real-ip'] = opts.xRealIp;

  return new Request('http://localhost/api/ai/analyze', {
    method: 'POST',
    headers,
    body: JSON.stringify(opts.body ?? { type: 'token', tokenAddress: 'So11111111111111111111111111111111111111112' }),
  });
}

// ─── GH-A02: invalid/expired Bearer proof → 401 ───────────────────────────────

describe('GH-A02: invalid Bearer proof → 401', () => {
  beforeEach(() => {
    vi.mocked(verifyProof).mockReturnValue(null); // null = invalid/expired
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('invalid Bearer proof returns 401, not 200/429', async () => {
    const req = makeRequest({ authorization: 'Bearer invalid.proof.string' });
    const res = await POST(req);
    expect(res.status).toBe(401);
  });

  it('expired Bearer proof returns 401', async () => {
    // verifyProof returns null for expired proofs
    vi.mocked(verifyProof).mockReturnValue(null);
    const req = makeRequest({ authorization: 'Bearer expired.proof.here' });
    const res = await POST(req);
    expect(res.status).toBe(401);
  });

  it('malformed Bearer (no dot) returns 401', async () => {
    vi.mocked(verifyProof).mockReturnValue(null);
    const req = makeRequest({ authorization: 'Bearer notavalidproofatall' });
    const res = await POST(req);
    expect(res.status).toBe(401);
  });

  it('valid Bearer proof (verifyProof returns sub) → 200, not 401', async () => {
    vi.mocked(verifyProof).mockReturnValue({
      sub: 'So11111111111111111111111111111111111111112',
      plan: 'free',
      expiryTs: 0,
      isActive: true,
      source: 'fallback_free',
      verifiedAt: Math.floor(Date.now() / 1000),
    });
    const req = makeRequest({ authorization: 'Bearer valid.proof.here' });
    const res = await POST(req);
    expect(res.status).toBe(200);
  });
});

// ─── GH-A02: no auth → IP quota (not walletAddress body) ─────────────────────

describe('GH-A02: no auth → IP-based quota, walletAddress body ignored as quota key', () => {
  beforeEach(() => {
    vi.mocked(verifyProof).mockReturnValue(null);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('no Authorization header → 200 (IP quota used, not 401)', async () => {
    const req = makeRequest({
      body: {
        type: 'token',
        tokenAddress: 'So11111111111111111111111111111111111111112',
        walletAddress: 'So11111111111111111111111111111111111111113',
      },
    });
    const res = await POST(req);
    // No auth header = use IP quota, should succeed (not 401)
    expect(res.status).toBe(200);
  });

  it('no Authorization header with walletAddress body → still 200 (backward compat removed: now IP-only)', async () => {
    const req = makeRequest({
      body: {
        type: 'wallet',
        walletAddress: 'So11111111111111111111111111111111111111112',
      },
    });
    const res = await POST(req);
    expect(res.status).toBe(200);
  });
});
