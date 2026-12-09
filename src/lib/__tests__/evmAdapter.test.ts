/**
 * EvmAdapter tests (Phase 04)
 *
 * Tests getNativeBalance and getTokenMetadata (implemented via viem),
 * and verifies all other methods throw UnsupportedCapabilityError.
 *
 * All viem and network calls are mocked.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { EvmAdapter, UnsupportedCapabilityError, getEvmAdapter } from '../chain/evm';
import { ChainAdapterError } from '../chain/adapter';
import { CHAIN_IDS, assetId } from '../chain/types';

// ---------------------------------------------------------------------------
// Mock viem — use vi.hoisted() so variables are available inside vi.mock factory
// ---------------------------------------------------------------------------

const { mockGetBalance, mockReadContract } = vi.hoisted(() => ({
  mockGetBalance: vi.fn(),
  mockReadContract: vi.fn(),
}));

vi.mock('viem', async (importOriginal) => {
  const actual = await importOriginal<typeof import('viem')>();
  return {
    ...actual,
    createPublicClient: vi.fn().mockReturnValue({
      getBalance: mockGetBalance,
      readContract: mockReadContract,
    }),
    http: vi.fn().mockReturnValue('mockTransport'),
    parseAbi: actual.parseAbi,
  };
});

vi.mock('viem/chains', () => ({
  mainnet: { id: 1, name: 'Ethereum' },
  bsc: { id: 56, name: 'BNB Smart Chain' },
  base: { id: 8453, name: 'Base' },
  arbitrum: { id: 42161, name: 'Arbitrum One' },
  polygon: { id: 137, name: 'Polygon' },
  avalanche: { id: 43114, name: 'Avalanche' },
}));

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

const EVM_ADDRESS = '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045';
const TOKEN_ADDRESS = '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48'; // USDC
const SOLANA_ADDRESS = 'So11111111111111111111111111111111111111112';

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('EvmAdapter', () => {
  let adapter: EvmAdapter;

  beforeEach(() => {
    vi.clearAllMocks();
    adapter = new EvmAdapter(CHAIN_IDS.EVM_ETHEREUM, 'Ethereum');
  });

  // -------------------------------------------------------------------------
  // constructor / getCapabilities
  // -------------------------------------------------------------------------

  it('has correct chainId and label', () => {
    expect(adapter.chainId).toBe(CHAIN_IDS.EVM_ETHEREUM);
    expect(adapter.label).toBe('Ethereum');
  });

  it('getCapabilities marks getNativeBalance and getTokenMetadata as true', () => {
    const caps = adapter.getCapabilities();
    expect(caps.getNativeBalance).toBe(true);
    expect(caps.getTokenMetadata).toBe(true);
  });

  it('getCapabilities marks all other capabilities as false', () => {
    const caps = adapter.getCapabilities();
    expect(caps.getTokenBalances).toBe(false);
    expect(caps.discoverPairs).toBe(false);
    expect(caps.getMarketData).toBe(false);
    expect(caps.getTransaction).toBe(false);
    expect(caps.simulateTransaction).toBe(false);
    expect(caps.buildSwap).toBe(false);
    expect(caps.getRiskData).toBe(false);
  });

  it('getEvmAdapter factory returns EvmAdapter instance', () => {
    const a = getEvmAdapter(CHAIN_IDS.EVM_BNB, 'BNB Chain');
    expect(a).toBeInstanceOf(EvmAdapter);
    expect(a.chainId).toBe(CHAIN_IDS.EVM_BNB);
  });

  // -------------------------------------------------------------------------
  // getNativeBalance
  // -------------------------------------------------------------------------

  describe('getNativeBalance', () => {
    it('returns balance in wei as string', async () => {
      mockGetBalance.mockResolvedValue(1_000_000_000_000_000_000n); // 1 ETH in wei
      const result = await adapter.getNativeBalance(EVM_ADDRESS);
      expect(result).toBe('1000000000000000000');
      expect(mockGetBalance).toHaveBeenCalledWith({ address: EVM_ADDRESS });
    });

    it('returns zero balance as string', async () => {
      mockGetBalance.mockResolvedValue(0n);
      const result = await adapter.getNativeBalance(EVM_ADDRESS);
      expect(result).toBe('0');
    });

    it('throws ChainAdapterError for non-EVM address', async () => {
      await expect(adapter.getNativeBalance(SOLANA_ADDRESS)).rejects.toThrow(ChainAdapterError);
      await expect(adapter.getNativeBalance(SOLANA_ADDRESS)).rejects.toThrow(
        'not a valid EVM address',
      );
    });

    it('throws UnsupportedCapabilityError for non-EVM chainId', async () => {
      const solanaAdapter = new EvmAdapter(CHAIN_IDS.SOLANA_MAINNET as any, 'Should fail');
      await expect(solanaAdapter.getNativeBalance(EVM_ADDRESS)).rejects.toThrow(
        UnsupportedCapabilityError,
      );
    });

    it('wraps RPC call failure in ChainAdapterError', async () => {
      mockGetBalance.mockRejectedValue(new Error('connection reset'));
      await expect(adapter.getNativeBalance(EVM_ADDRESS)).rejects.toThrow(ChainAdapterError);
      await expect(adapter.getNativeBalance(EVM_ADDRESS)).rejects.toThrow('getNativeBalance failed');
    });
  });

  // -------------------------------------------------------------------------
  // getTokenMetadata
  // -------------------------------------------------------------------------

  describe('getTokenMetadata', () => {
    it('returns ERC-20 metadata fields', async () => {
      mockReadContract
        .mockResolvedValueOnce('USD Coin')    // name()
        .mockResolvedValueOnce('USDC')         // symbol()
        .mockResolvedValueOnce(6)              // decimals()
        .mockResolvedValueOnce(100_000_000_000n); // totalSupply()

      const asset = assetId(CHAIN_IDS.EVM_ETHEREUM, TOKEN_ADDRESS);
      const result = await adapter.getTokenMetadata(asset);

      expect(result.name).toBe('USD Coin');
      expect(result.symbol).toBe('USDC');
      expect(result.decimals).toBe(6);
      expect(result.source).toBe('on-chain');
      expect(result.asset).toEqual(asset);
      expect(result.fetchedAt).toBeGreaterThan(0);
    });

    it('throws ChainAdapterError for non-EVM token address', async () => {
      const asset = assetId(CHAIN_IDS.EVM_ETHEREUM, SOLANA_ADDRESS);
      await expect(adapter.getTokenMetadata(asset)).rejects.toThrow(ChainAdapterError);
      await expect(adapter.getTokenMetadata(asset)).rejects.toThrow('not a valid EVM address');
    });

    it('throws UnsupportedCapabilityError for non-EVM chainId', async () => {
      const solanaAdapter = new EvmAdapter(CHAIN_IDS.SOLANA_MAINNET as any, 'Should fail');
      const asset = assetId(CHAIN_IDS.SOLANA_MAINNET, TOKEN_ADDRESS);
      await expect(solanaAdapter.getTokenMetadata(asset)).rejects.toThrow(
        UnsupportedCapabilityError,
      );
    });

    it('wraps readContract failure in ChainAdapterError', async () => {
      mockReadContract.mockRejectedValue(new Error('execution reverted'));
      const asset = assetId(CHAIN_IDS.EVM_ETHEREUM, TOKEN_ADDRESS);
      await expect(adapter.getTokenMetadata(asset)).rejects.toThrow(ChainAdapterError);
      await expect(adapter.getTokenMetadata(asset)).rejects.toThrow('getTokenMetadata failed');
    });
  });

  // -------------------------------------------------------------------------
  // Unsupported methods — all must throw UnsupportedCapabilityError
  // -------------------------------------------------------------------------

  describe('unsupported methods', () => {
    it('getTokenBalances throws UnsupportedCapabilityError', async () => {
      await expect(adapter.getTokenBalances(EVM_ADDRESS)).rejects.toThrow(
        UnsupportedCapabilityError,
      );
    });

    it('discoverPairs throws UnsupportedCapabilityError', async () => {
      await expect(adapter.discoverPairs()).rejects.toThrow(UnsupportedCapabilityError);
    });

    it('getMarketData throws UnsupportedCapabilityError', async () => {
      const asset = assetId(CHAIN_IDS.EVM_ETHEREUM, TOKEN_ADDRESS);
      await expect(adapter.getMarketData(asset)).rejects.toThrow(UnsupportedCapabilityError);
    });

    it('getTransaction throws UnsupportedCapabilityError', async () => {
      await expect(adapter.getTransaction('0xabc')).rejects.toThrow(UnsupportedCapabilityError);
    });

    it('simulateTransaction throws UnsupportedCapabilityError', async () => {
      await expect(adapter.simulateTransaction('base64data')).rejects.toThrow(
        UnsupportedCapabilityError,
      );
    });

    it('buildSwap throws UnsupportedCapabilityError', async () => {
      const asset = assetId(CHAIN_IDS.EVM_ETHEREUM, TOKEN_ADDRESS);
      await expect(
        adapter.buildSwap({
          inputAsset: asset,
          outputAsset: asset,
          inputAmountRaw: '1000',
          slippageBps: 50,
          walletAddress: EVM_ADDRESS,
        }),
      ).rejects.toThrow(UnsupportedCapabilityError);
    });

    it('getRiskData throws UnsupportedCapabilityError', async () => {
      const asset = assetId(CHAIN_IDS.EVM_ETHEREUM, TOKEN_ADDRESS);
      await expect(adapter.getRiskData(asset)).rejects.toThrow(UnsupportedCapabilityError);
    });
  });

  // -------------------------------------------------------------------------
  // Multiple EVM chain IDs
  // -------------------------------------------------------------------------

  describe('multi-chain adapter instances', () => {
    it('BNB adapter has correct chainId', async () => {
      const bnb = new EvmAdapter(CHAIN_IDS.EVM_BNB, 'BNB Chain');
      mockGetBalance.mockResolvedValue(500_000_000_000_000_000n);
      const result = await bnb.getNativeBalance(EVM_ADDRESS);
      expect(result).toBe('500000000000000000');
    });

    it('Base adapter has correct chainId', async () => {
      const baseAdapter = new EvmAdapter(CHAIN_IDS.EVM_BASE, 'Base');
      expect(baseAdapter.chainId).toBe(CHAIN_IDS.EVM_BASE);
    });

    it('Arbitrum adapter has correct chainId', async () => {
      const arb = new EvmAdapter(CHAIN_IDS.EVM_ARBITRUM, 'Arbitrum');
      expect(arb.chainId).toBe(CHAIN_IDS.EVM_ARBITRUM);
    });
  });
});
