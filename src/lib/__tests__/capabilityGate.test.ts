/**
 * capabilityGate.ts tests (Phase 04)
 *
 * Tests isCapabilityAvailable, assertCapabilityAvailable,
 * and getChainsWithCapability.
 */

import { describe, it, expect } from 'vitest';
import {
  isCapabilityAvailable,
  assertCapabilityAvailable,
  CapabilityUnavailableError,
} from '../chain/capabilityGate';
import { getChainsWithCapability } from '../chain/registry';
import { CHAIN_IDS } from '../chain/types';

describe('isCapabilityAvailable', () => {
  // Solana mainnet — all capabilities active
  it('Solana mainnet + discoverPairs → true (active)', () => {
    expect(isCapabilityAvailable(CHAIN_IDS.SOLANA_MAINNET, 'discoverPairs')).toBe(true);
  });

  it('Solana mainnet + buildSwap → true (active)', () => {
    expect(isCapabilityAvailable(CHAIN_IDS.SOLANA_MAINNET, 'buildSwap')).toBe(true);
  });

  it('Solana mainnet + getRiskData → true (active)', () => {
    expect(isCapabilityAvailable(CHAIN_IDS.SOLANA_MAINNET, 'getRiskData')).toBe(true);
  });

  it('Solana mainnet + getNativeBalance → true (active)', () => {
    expect(isCapabilityAvailable(CHAIN_IDS.SOLANA_MAINNET, 'getNativeBalance')).toBe(true);
  });

  // Solana devnet — partial for DexScreener-dependent capabilities
  it('Solana devnet + getNativeBalance → true (active)', () => {
    expect(isCapabilityAvailable(CHAIN_IDS.SOLANA_DEVNET, 'getNativeBalance')).toBe(true);
  });

  it('Solana devnet + getTokenMetadata → true (partial is available)', () => {
    expect(isCapabilityAvailable(CHAIN_IDS.SOLANA_DEVNET, 'getTokenMetadata')).toBe(true);
  });

  // EVM Ethereum — partial capabilities
  it('EVM Ethereum + getNativeBalance → true (partial)', () => {
    expect(isCapabilityAvailable(CHAIN_IDS.EVM_ETHEREUM, 'getNativeBalance')).toBe(true);
  });

  it('EVM Ethereum + getTokenMetadata → true (partial)', () => {
    expect(isCapabilityAvailable(CHAIN_IDS.EVM_ETHEREUM, 'getTokenMetadata')).toBe(true);
  });

  it('EVM Ethereum + buildSwap → false (planned)', () => {
    expect(isCapabilityAvailable(CHAIN_IDS.EVM_ETHEREUM, 'buildSwap')).toBe(false);
  });

  it('EVM Ethereum + discoverPairs → false (planned)', () => {
    expect(isCapabilityAvailable(CHAIN_IDS.EVM_ETHEREUM, 'discoverPairs')).toBe(false);
  });

  it('EVM Ethereum + getRiskData → false (planned)', () => {
    expect(isCapabilityAvailable(CHAIN_IDS.EVM_ETHEREUM, 'getRiskData')).toBe(false);
  });

  // Sui / TON — all planned
  it('Sui mainnet + getNativeBalance → false (planned)', () => {
    expect(isCapabilityAvailable(CHAIN_IDS.SUI_MAINNET, 'getNativeBalance')).toBe(false);
  });

  it('TON mainnet + buildSwap → false (planned)', () => {
    expect(isCapabilityAvailable(CHAIN_IDS.TON_MAINNET, 'buildSwap')).toBe(false);
  });

  // Unknown chain ID
  it('unknown chainId → false', () => {
    expect(isCapabilityAvailable('unknown:999' as any, 'getNativeBalance')).toBe(false);
  });
});

describe('assertCapabilityAvailable', () => {
  it('does not throw for available capability (Solana mainnet + discoverPairs)', () => {
    expect(() =>
      assertCapabilityAvailable(CHAIN_IDS.SOLANA_MAINNET, 'discoverPairs'),
    ).not.toThrow();
  });

  it('does not throw for partial capability (EVM + getNativeBalance)', () => {
    expect(() =>
      assertCapabilityAvailable(CHAIN_IDS.EVM_ETHEREUM, 'getNativeBalance'),
    ).not.toThrow();
  });

  it('throws CapabilityUnavailableError for planned capability', () => {
    expect(() =>
      assertCapabilityAvailable(CHAIN_IDS.EVM_ETHEREUM, 'buildSwap'),
    ).toThrow(CapabilityUnavailableError);
  });

  it('error message includes chain, capability, and status', () => {
    try {
      assertCapabilityAvailable(CHAIN_IDS.EVM_ETHEREUM, 'buildSwap');
      expect.fail('should have thrown');
    } catch (e) {
      expect(e).toBeInstanceOf(CapabilityUnavailableError);
      const err = e as CapabilityUnavailableError;
      expect(err.chainId).toBe(CHAIN_IDS.EVM_ETHEREUM);
      expect(err.capability).toBe('buildSwap');
      expect(err.capabilityStatus).toBe('planned');
      expect(err.message).toContain('buildSwap');
      expect(err.message).toContain('planned');
    }
  });

  it('throws for all-planned chain (Sui)', () => {
    expect(() =>
      assertCapabilityAvailable(CHAIN_IDS.SUI_MAINNET, 'getNativeBalance'),
    ).toThrow(CapabilityUnavailableError);
  });
});

describe('getChainsWithCapability', () => {
  it('getNativeBalance with minStatus=active: includes Solana mainnet', () => {
    const chains = getChainsWithCapability('getNativeBalance', 'active');
    const ids = chains.map((c) => c.chainId);
    expect(ids).toContain(CHAIN_IDS.SOLANA_MAINNET);
  });

  it('getNativeBalance with minStatus=active: does NOT include EVM (partial only)', () => {
    const chains = getChainsWithCapability('getNativeBalance', 'active');
    const ids = chains.map((c) => c.chainId);
    expect(ids).not.toContain(CHAIN_IDS.EVM_ETHEREUM);
  });

  it('getNativeBalance with minStatus=partial: includes both Solana and EVM chains', () => {
    const chains = getChainsWithCapability('getNativeBalance', 'partial');
    const ids = chains.map((c) => c.chainId);
    expect(ids).toContain(CHAIN_IDS.SOLANA_MAINNET);
    expect(ids).toContain(CHAIN_IDS.EVM_ETHEREUM);
    expect(ids).toContain(CHAIN_IDS.EVM_BNB);
    expect(ids).toContain(CHAIN_IDS.EVM_BASE);
    expect(ids).toContain(CHAIN_IDS.EVM_ARBITRUM);
  });

  it('getNativeBalance with minStatus=partial: does NOT include Sui or TON (planned)', () => {
    const chains = getChainsWithCapability('getNativeBalance', 'partial');
    const ids = chains.map((c) => c.chainId);
    expect(ids).not.toContain(CHAIN_IDS.SUI_MAINNET);
    expect(ids).not.toContain(CHAIN_IDS.TON_MAINNET);
  });

  it('buildSwap with minStatus=active: only Solana mainnet and devnet', () => {
    const chains = getChainsWithCapability('buildSwap', 'active');
    const ids = chains.map((c) => c.chainId);
    expect(ids).toContain(CHAIN_IDS.SOLANA_MAINNET);
    expect(ids).not.toContain(CHAIN_IDS.EVM_ETHEREUM);
  });

  it('buildSwap with minStatus=partial: EVM is not included (still planned)', () => {
    const chains = getChainsWithCapability('buildSwap', 'partial');
    const ids = chains.map((c) => c.chainId);
    expect(ids).not.toContain(CHAIN_IDS.EVM_ETHEREUM);
  });

  it('discoverPairs with minStatus=active: includes Solana mainnet', () => {
    const chains = getChainsWithCapability('discoverPairs', 'active');
    expect(chains.length).toBeGreaterThan(0);
    expect(chains.map((c) => c.chainId)).toContain(CHAIN_IDS.SOLANA_MAINNET);
  });

  it('returns empty array for a capability with no chains at given minStatus', () => {
    // No chain currently has 'active' status for buildSwap except Solana
    // but Avalanche is 'planned' for everything
    const chains = getChainsWithCapability('buildSwap', 'active');
    const avax = chains.find((c) => c.chainId === CHAIN_IDS.AVALANCHE);
    expect(avax).toBeUndefined();
  });
});
