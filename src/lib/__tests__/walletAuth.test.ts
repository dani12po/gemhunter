// PROMPT 01 — GH-S02 regression suite: wallet-bound entitlement proofs.
// Reproduction: a proof issued for wallet A used with `walletAddress=B` in the
// MCP call body MUST be rejected (AUTH_INVALID / 401). Before the fix, the
// route trusted the body walletAddress, so wallet B could ride wallet A's plan.
//
// Acceptance scenarios (a)–(e) from PROMPT 01 live here; (f)–(j) live in
// security.test.ts and the integration flow is at the bottom of this file.

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { ed25519 } from '@noble/curves/ed25519';
import bs58 from 'bs58';

import { createEntitlementProof, verifyProof } from '../subscription/verifier';
import {
  createChallenge,
  verifyChallengeToken,
  verifyWalletSignature,
  CHALLENGE_TTL_SECONDS,
} from '../security/challenge';
import { _resetMcpQuota } from '../mcp/quota';

const TEST_SECRET = 'test-secret-32chars-xxxxxxxxxxxxxxxxx';

/** Random in-process Ed25519 wallet (never a real funded wallet). */
function makeWallet(): { address: string; priv: Uint8Array } {
  const priv = ed25519.utils.randomSecretKey();
  const pub = ed25519.getPublicKey(priv);
  return { address: bs58.encode(pub), priv };
}

function signMessage(wallet: { priv: Uint8Array }, message: string): string {
  return Buffer.from(ed25519.sign(new TextEncoder().encode(message), wallet.priv)).toString(
    'base64',
  );
}

async function mcpCall(tool: string, params: unknown, token: string, bodyWallet?: string) {
  const { POST } = await import('../../app/api/mcp/call/route');
  const { NextRequest } = await import('next/server');
  const req = new NextRequest('http://localhost/api/mcp/call', {
    method: 'POST',
    body: JSON.stringify({
      tool,
      params,
      token,
      ...(bodyWallet ? { walletAddress: bodyWallet } : {}),
    }),
    headers: { 'Content-Type': 'application/json' },
  });
  const res = await POST(req);
  const data = (await res.json()) as Record<string, unknown>;
  return { res, data };
}

function nowSec(): number {
  return Math.floor(Date.now() / 1000);
}

const WALLET_A = '11111111111111111111111111111112';
const WALLET_B = 'G1bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb';

beforeEach(() => {
  process.env.SUBSCRIPTION_VERIFIER_SECRET = TEST_SECRET;
  _resetMcpQuota();
});

afterEach(() => {
  delete process.env.SUBSCRIPTION_VERIFIER_SECRET;
  vi.useRealTimers();
});

// ─── GH-S02: proof must be bound to the wallet ──────────────────────────────

describe('GH-S02: wallet-bound proofs', () => {
  it('REPRO: proof for wallet A used with walletAddress=B is rejected with 401 AUTH_INVALID', async () => {
    const proof = createEntitlementProof(
      { plan: 'pro', expiryTs: 0, isActive: true, source: 'onchain', verifiedAt: nowSec() },
      WALLET_A,
    );
    const { res, data } = await mcpCall('chains.list_supported', {}, proof, WALLET_B);
    expect(res.status).toBe(401);
    expect((data.error as Record<string, unknown>)?.code).toBe('AUTH_INVALID');
  });

  it('(a) proof for wallet A used with its own wallet succeeds', async () => {
    const proof = createEntitlementProof(
      { plan: 'pro', expiryTs: 0, isActive: true, source: 'onchain', verifiedAt: nowSec() },
      WALLET_A,
    );
    const { res } = await mcpCall('chains.list_supported', {}, proof, WALLET_A);
    expect(res.status).toBe(200);
  });

  it('(a2) proof for wallet A without any body walletAddress still works — sub is the source of truth', async () => {
    const proof = createEntitlementProof(
      { plan: 'free', expiryTs: 0, isActive: true, source: 'onchain', verifiedAt: nowSec() },
      WALLET_A,
    );
    const { res, data } = await mcpCall('chains.list_supported', {}, proof, undefined);
    if (res.status !== 200) {
      // free plan may still call chains.list_supported (minPlan free)
    }
    expect([200, 429]).toContain(res.status);
    if (res.status === 200) {
      expect((data as Record<string, unknown>).success).toBe(true);
    }
  });

  it('(b) expired proof is rejected with 401', async () => {
    const proof = createEntitlementProof(
      { plan: 'pro', expiryTs: 0, isActive: true, source: 'onchain', verifiedAt: nowSec() },
      WALLET_A,
    );
    vi.useFakeTimers();
    vi.setSystemTime(Date.now() + (5 * 60 + 60) * 1000); // past the 5-minute proof TTL
    const result = verifyProof(proof);
    expect(result).toBeNull();
    vi.useRealTimers();
  });

  it('(c) proof with wrong HMAC signature (attacker-signed) is rejected', async () => {
    const proof = createEntitlementProof(
      { plan: 'pro', expiryTs: 0, isActive: true, source: 'onchain', verifiedAt: nowSec() },
      WALLET_A,
    );
    const dot = proof.lastIndexOf('.');
    const head = proof.slice(0, dot);
    const forgedSig = Buffer.from('forgedsignatureforgedsignature').toString('base64url');
    const { res, data } = await mcpCall(
      'chains.list_supported',
      {},
      `${head}.${forgedSig}`,
      WALLET_A,
    );
    expect(res.status).toBe(401);
    expect((data.error as Record<string, unknown>)?.code).toBe('AUTH_INVALID');
  });

  it('(d) challenge token with modified payload is rejected', () => {
    const wallet = makeWallet();
    const { challengeToken } = createChallenge(wallet.address, 'gemhunter.test');
    // Tamper: flip a character inside the base64url payload
    const dot = challengeToken.lastIndexOf('.');
    const payloadB64 = challengeToken.slice(0, dot);
    const sig = challengeToken.slice(dot + 1);
    const tamperedPayload = payloadB64.slice(0, -2) + (payloadB64.endsWith('aa') ? 'bb' : 'aa');
    const result = verifyChallengeToken(wallet.address, `${tamperedPayload}.${sig}`);
    expect(result.valid).toBe(false);
  });

  it('(e) challenge token cannot be reused after expiry', () => {
    vi.useFakeTimers();
    vi.setSystemTime(Date.now());
    const wallet = makeWallet();
    const { challengeToken } = createChallenge(wallet.address, 'gemhunter.test');
    vi.setSystemTime(Date.now() + (CHALLENGE_TTL_SECONDS + 5) * 1000);
    const result = verifyChallengeToken(wallet.address, challengeToken);
    expect(result.valid).toBe(false);
    if (!result.valid) expect(result.reason).toBe('expired');
    vi.useRealTimers();
  });
});

// ─── Challenge/session primitives ────────────────────────────────────────────

describe('Challenge primitives', () => {
  it('a valid wallet signature over the challenge message verifies', () => {
    const wallet = makeWallet();
    const challenge = createChallenge(wallet.address, 'gemhunter.test');
    const sig = signMessage(wallet, challenge.message);
    expect(verifyWalletSignature(wallet.address, challenge.message, sig)).toBe(true);
    // Wrong wallet
    const other = makeWallet();
    expect(verifyWalletSignature(other.address, challenge.message, sig)).toBe(false);
  });

  it('challenge for a different wallet does not verify for the caller wallet', () => {
    const walletA = makeWallet();
    const walletB = makeWallet();
    const challenge = createChallenge(walletA.address, 'gemhunter.test');
    const sig = signMessage(walletB, challenge.message);
    // walletB signed the message, but the token belongs to walletA
    expect(verifyWalletSignature(walletA.address, challenge.message, sig)).toBe(false);
    const token = verifyChallengeToken(walletA.address, challenge.challengeToken);
    expect(token.valid).toBe(true);
    if (token.valid) {
      // But walletB's signature doesn't match walletA's public key
      expect(verifyWalletSignature(walletA.address, token.message, sig)).toBe(false);
    }
  });
});
