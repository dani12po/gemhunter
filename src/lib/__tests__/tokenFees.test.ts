import { describe, it, expect } from 'vitest';
import { calculateTokenFees, platformFeeLamports } from '../token/fees';

const noOptions = { revokeMint: false, revokeFreeze: false, makeImmutable: false };

describe('calculateTokenFees', () => {
  it('charges nothing until core fields exist', () => {
    const fees = calculateTokenFees({
      hasCoreFields: false,
      hasDescription: false,
      hasLogo: false,
      hasWebsite: false,
      hasTwitter: false,
      hasTelegram: false,
      options: noOptions,
    });
    expect(fees).toEqual({ base: 0, optional: 0, security: 0, total: 0 });
  });

  it('charges the base fee when core fields are present', () => {
    const fees = calculateTokenFees({
      hasCoreFields: true,
      hasDescription: false,
      hasLogo: false,
      hasWebsite: false,
      hasTwitter: false,
      hasTelegram: false,
      options: noOptions,
    });
    expect(fees.base).toBe(0.1);
    expect(fees.total).toBe(0.1);
  });

  it('adds 0.01 per optional metadata field', () => {
    const fees = calculateTokenFees({
      hasCoreFields: true,
      hasDescription: true,
      hasLogo: true,
      hasWebsite: true,
      hasTwitter: true,
      hasTelegram: true,
      options: noOptions,
    });
    expect(fees.optional).toBe(0.05);
    expect(fees.total).toBe(0.15);
  });

  it('adds 0.01 per security option', () => {
    const fees = calculateTokenFees({
      hasCoreFields: true,
      hasDescription: false,
      hasLogo: false,
      hasWebsite: false,
      hasTwitter: false,
      hasTelegram: false,
      options: { revokeMint: true, revokeFreeze: true, makeImmutable: true },
    });
    expect(fees.security).toBe(0.03);
    expect(fees.total).toBe(0.13);
  });

  it('computes the full stack without float artefacts', () => {
    const fees = calculateTokenFees({
      hasCoreFields: true,
      hasDescription: true,
      hasLogo: true,
      hasWebsite: false,
      hasTwitter: false,
      hasTelegram: false,
      options: { revokeMint: true, revokeFreeze: true, makeImmutable: true },
    });
    expect(fees.total).toBe(0.15);
    expect(fees.total).not.toBe(0.16000000000000003);
  });
});

describe('platformFeeLamports', () => {
  it('converts SOL fee to lamports exactly', () => {
    expect(platformFeeLamports(0.1)).toBe(100_000_000n);
    expect(platformFeeLamports(0.16)).toBe(160_000_000n);
    expect(platformFeeLamports(0)).toBe(0n);
  });
});
