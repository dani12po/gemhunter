/**
 * Tests for identity types, challenge builder, and plan normalization.
 */
import { describe, it, expect } from 'vitest';
import { formatWalletId, parseWalletId } from '../identity/types';
import type { WalletIdentifier } from '../identity/types';
import {
  buildLinkChallenge,
  buildUnlinkChallenge,
  formatChallengeMessage,
} from '../identity/challengeBuilder';
import { normalizePlanId, PLAN_ALIAS } from '../subscription/types';

// ─── formatWalletId ───────────────────────────────────────────────────────────

describe('formatWalletId', () => {
  it('formats a Solana mainnet-beta address', () => {
    const w: WalletIdentifier = {
      namespace: 'solana',
      chainId: 'mainnet-beta',
      address: 'ABC123XYZ456',
    };
    expect(formatWalletId(w)).toBe('solana:mainnet-beta:ABC123XYZ456');
  });

  it('formats an EVM (Ethereum mainnet) address', () => {
    const w: WalletIdentifier = {
      namespace: 'evm',
      chainId: '1',
      address: '0xABCDEF1234567890',
    };
    expect(formatWalletId(w)).toBe('evm:1:0xABCDEF1234567890');
  });

  it('formats a Solana devnet address', () => {
    const w: WalletIdentifier = {
      namespace: 'solana',
      chainId: 'devnet',
      address: 'DevWallet123',
    };
    expect(formatWalletId(w)).toBe('solana:devnet:DevWallet123');
  });

  it('formats a Base (EVM L2) address', () => {
    const w: WalletIdentifier = {
      namespace: 'evm',
      chainId: '8453',
      address: '0xBase',
    };
    expect(formatWalletId(w)).toBe('evm:8453:0xBase');
  });
});

// ─── parseWalletId ────────────────────────────────────────────────────────────

describe('parseWalletId', () => {
  it('round-trips a Solana wallet ID', () => {
    const original: WalletIdentifier = {
      namespace: 'solana',
      chainId: 'mainnet-beta',
      address: 'SolAddr123',
    };
    const parsed = parseWalletId(formatWalletId(original));
    expect(parsed).toEqual(original);
  });

  it('round-trips an EVM wallet ID', () => {
    const original: WalletIdentifier = {
      namespace: 'evm',
      chainId: '1',
      address: '0xDEADBEEF',
    };
    const parsed = parseWalletId(formatWalletId(original));
    expect(parsed).toEqual(original);
  });

  it('returns null for a string missing the second colon', () => {
    expect(parseWalletId('solana:mainnet-beta')).toBeNull();
  });

  it('returns null for a string with no colons', () => {
    expect(parseWalletId('invalid')).toBeNull();
  });
});

// ─── buildLinkChallenge ───────────────────────────────────────────────────────

describe('buildLinkChallenge', () => {
  const domain = 'gemhunter.app';
  const origin = 'https://gemhunter.app';
  const identityId = '11111111-1111-1111-1111-111111111111';
  const wallet: WalletIdentifier = {
    namespace: 'solana',
    chainId: 'mainnet-beta',
    address: 'TestWallet123',
  };

  it('sets action to link', () => {
    const c = buildLinkChallenge(domain, origin, identityId, wallet);
    expect(c.action).toBe('link');
  });

  it('sets domain and origin', () => {
    const c = buildLinkChallenge(domain, origin, identityId, wallet);
    expect(c.domain).toBe(domain);
    expect(c.origin).toBe(origin);
  });

  it('sets identityId', () => {
    const c = buildLinkChallenge(domain, origin, identityId, wallet);
    expect(c.identityId).toBe(identityId);
  });

  it('sets walletId to formatted wallet identifier', () => {
    const c = buildLinkChallenge(domain, origin, identityId, wallet);
    expect(c.walletId).toBe(formatWalletId(wallet));
  });

  it('generates a non-empty hex nonce', () => {
    const c = buildLinkChallenge(domain, origin, identityId, wallet);
    expect(c.nonce).toMatch(/^[0-9a-f]{32}$/);
  });

  it('generates unique nonces across calls', () => {
    const c1 = buildLinkChallenge(domain, origin, identityId, wallet);
    const c2 = buildLinkChallenge(domain, origin, identityId, wallet);
    expect(c1.nonce).not.toBe(c2.nonce);
  });

  it('sets expiresAt to issuedAt + 300 seconds', () => {
    const before = Date.now();
    const c = buildLinkChallenge(domain, origin, identityId, wallet);
    const after = Date.now();

    const issuedMs = new Date(c.issuedAt).getTime();
    const expiresMs = new Date(c.expiresAt).getTime();

    expect(issuedMs).toBeGreaterThanOrEqual(before);
    expect(issuedMs).toBeLessThanOrEqual(after);
    expect(expiresMs - issuedMs).toBe(300_000);
  });

  it('includes default scopes', () => {
    const c = buildLinkChallenge(domain, origin, identityId, wallet);
    expect(c.scopes.length).toBeGreaterThan(0);
    expect(c.scopes).toContain('quota:read');
  });

  it('accepts custom scopes', () => {
    const customScopes = ['custom:scope1', 'custom:scope2'];
    const c = buildLinkChallenge(domain, origin, identityId, wallet, customScopes);
    expect(c.scopes).toEqual(customScopes);
  });
});

// ─── buildUnlinkChallenge ─────────────────────────────────────────────────────

describe('buildUnlinkChallenge', () => {
  const domain = 'gemhunter.app';
  const origin = 'https://gemhunter.app';
  const identityId = '22222222-2222-2222-2222-222222222222';
  const wallet: WalletIdentifier = {
    namespace: 'evm',
    chainId: '1',
    address: '0xEVM',
  };

  it('sets action to unlink', () => {
    const c = buildUnlinkChallenge(domain, origin, identityId, wallet);
    expect(c.action).toBe('unlink');
  });

  it('sets walletId correctly for EVM wallet', () => {
    const c = buildUnlinkChallenge(domain, origin, identityId, wallet);
    expect(c.walletId).toBe('evm:1:0xEVM');
  });

  it('sets expiresAt to issuedAt + 300 seconds', () => {
    const c = buildUnlinkChallenge(domain, origin, identityId, wallet);
    const issuedMs = new Date(c.issuedAt).getTime();
    const expiresMs = new Date(c.expiresAt).getTime();
    expect(expiresMs - issuedMs).toBe(300_000);
  });
});

// ─── formatChallengeMessage ───────────────────────────────────────────────────

describe('formatChallengeMessage', () => {
  it('includes domain, walletId, nonce, and action in the message', () => {
    const wallet: WalletIdentifier = {
      namespace: 'solana',
      chainId: 'mainnet-beta',
      address: 'MessageWallet',
    };
    const c = buildLinkChallenge('gemhunter.app', 'https://gemhunter.app', 'id-1', wallet);
    const msg = formatChallengeMessage(c);

    expect(msg).toContain('gemhunter.app');
    expect(msg).toContain(c.walletId);
    expect(msg).toContain(c.nonce);
    expect(msg).toContain('link');
  });

  it('includes unlink action text for unlink challenges', () => {
    const wallet: WalletIdentifier = {
      namespace: 'evm',
      chainId: '1',
      address: '0xUnlink',
    };
    const c = buildUnlinkChallenge('gemhunter.app', 'https://gemhunter.app', 'id-2', wallet);
    const msg = formatChallengeMessage(c);
    expect(msg).toContain('unlink');
  });
});

// ─── normalizePlanId ──────────────────────────────────────────────────────────

describe('normalizePlanId', () => {
  it('maps starter to intro', () => {
    expect(normalizePlanId('starter')).toBe('intro');
  });

  it('maps elite to premium', () => {
    expect(normalizePlanId('elite')).toBe('premium');
  });

  it('passes pro through unchanged', () => {
    expect(normalizePlanId('pro')).toBe('pro');
  });

  it('passes free through unchanged', () => {
    expect(normalizePlanId('free')).toBe('free');
  });

  it('passes intro through unchanged (canonical name)', () => {
    expect(normalizePlanId('intro')).toBe('intro');
  });

  it('passes premium through unchanged (canonical name)', () => {
    expect(normalizePlanId('premium')).toBe('premium');
  });

  it('maps unknown string to free', () => {
    expect(normalizePlanId('unknown')).toBe('free');
  });

  it('maps empty string to free', () => {
    expect(normalizePlanId('')).toBe('free');
  });

  it('maps arbitrary garbage to free', () => {
    expect(normalizePlanId('ULTRA_PLAN_9000')).toBe('free');
  });
});

// ─── PLAN_ALIAS ───────────────────────────────────────────────────────────────

describe('PLAN_ALIAS', () => {
  it('maps every legacy name to a canonical name', () => {
    expect(PLAN_ALIAS.free).toBe('free');
    expect(PLAN_ALIAS.starter).toBe('intro');
    expect(PLAN_ALIAS.pro).toBe('pro');
    expect(PLAN_ALIAS.elite).toBe('premium');
  });
});
