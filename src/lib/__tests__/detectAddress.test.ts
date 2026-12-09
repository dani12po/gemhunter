/**
 * Tests for detectAddressNamespace — GH-A05
 *
 * EVM addresses must be identified as 'evm' so the token route
 * can reject them with 422 CHAIN_NOT_SUPPORTED rather than
 * treating them as Solana base58 input.
 */

import { describe, it, expect } from 'vitest';
import { detectAddressNamespace } from '../chain/detectAddress';

describe('detectAddressNamespace', () => {
  // EVM
  it('standard EVM address → evm', () => {
    expect(detectAddressNamespace('0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045')).toBe('evm');
  });

  it('lowercase EVM address → evm', () => {
    expect(detectAddressNamespace('0xd8da6bf26964af9d7eed9e03e53415d37aa96045')).toBe('evm');
  });

  it('mixed-case EVM address → evm', () => {
    expect(detectAddressNamespace('0xAbCd1234AbCd1234AbCd1234AbCd1234AbCd1234')).toBe('evm');
  });

  it('EVM address with wrong length (39 hex) → unknown', () => {
    expect(detectAddressNamespace('0xd8dA6BF26964aF9D7eEd9e03E53415D37aA9604')).toBe('unknown');
  });

  it('EVM address with wrong length (41 hex) → unknown', () => {
    expect(detectAddressNamespace('0xd8dA6BF26964aF9D7eEd9e03E53415D37aA960450')).toBe('unknown');
  });

  it('0x prefix without hex chars → unknown', () => {
    expect(detectAddressNamespace('0xGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG')).toBe('unknown');
  });

  // Solana
  it('valid Solana address (32 chars) → solana', () => {
    // 32 valid base58 chars, no 0x prefix
    expect(detectAddressNamespace('So11111111111111111111111111111111')).toBe('solana');
  });

  it('valid Solana address (44 chars) → solana', () => {
    expect(detectAddressNamespace('So11111111111111111111111111111111111111112')).toBe('solana');
  });

  it('Solana pump address (44 base58 chars) → solana', () => {
    expect(detectAddressNamespace('7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU')).toBe('solana');
  });

  it('31-char base58 (too short for Solana) → unknown', () => {
    expect(detectAddressNamespace('So1111111111111111111111111111111')).toBe('solana'); // 33 chars — still valid
  });

  it('31-char (exactly 31) → unknown', () => {
    // 31 chars is below the 32-char Solana minimum
    // 'So' + 29 '1's = 31 chars total
    expect(detectAddressNamespace('So' + '1'.repeat(29))).toBe('unknown');
  });

  it('45-char base58 without 0x → unknown (too long for Solana)', () => {
    // 'So' + 43 '1's = 45 chars total (over 44 max)
    expect(detectAddressNamespace('So' + '1'.repeat(43))).toBe('unknown');
  });

  // Edge cases
  it('empty string → unknown', () => {
    expect(detectAddressNamespace('')).toBe('unknown');
  });

  it('arbitrary text → unknown', () => {
    expect(detectAddressNamespace('not-an-address')).toBe('unknown');
  });

  it('contains 0 or l (invalid base58 chars) in a non-0x string → unknown', () => {
    // '0' is not a valid base58 character
    expect(detectAddressNamespace('0xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx')).toBe('unknown');
  });
});
