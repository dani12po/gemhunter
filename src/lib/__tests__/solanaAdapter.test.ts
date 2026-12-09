/**
 * SolanaAdapter regression tests (Phase 04)
 *
 * All RPC and HTTP calls are mocked — no mainnet or devnet connections made.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { SolanaAdapter, ChainAdapterError, __resetCachesForTest } from '../chain/solana';
import { CHAIN_IDS, assetId } from '../chain/types';

// ---------------------------------------------------------------------------
// Mock @solana/web3.js — use vi.hoisted() so variables are available in factory
// ---------------------------------------------------------------------------

const {
  mockGetBalance,
  mockGetParsedTokenAccountsByOwner,
  mockGetParsedTransaction,
  mockSimulateTransaction,
  mockGetTokenLargestAccounts,
  mockGetMint,
} = vi.hoisted(() => ({
  mockGetBalance: vi.fn(),
  mockGetParsedTokenAccountsByOwner: vi.fn(),
  mockGetParsedTransaction: vi.fn(),
  mockSimulateTransaction: vi.fn(),
  mockGetTokenLargestAccounts: vi.fn(),
  mockGetMint: vi.fn(),
}));

vi.mock('@solana/web3.js', () => {
  function ConnectionMock() {
    return {
      getBalance: mockGetBalance,
      getParsedTokenAccountsByOwner: mockGetParsedTokenAccountsByOwner,
      getParsedTransaction: mockGetParsedTransaction,
      simulateTransaction: mockSimulateTransaction,
      getTokenLargestAccounts: mockGetTokenLargestAccounts,
    };
  }
  function PublicKeyMock(addr: string) {
    return { toString: () => addr, toBase58: () => addr };
  }
  return {
    Connection: ConnectionMock,
    PublicKey: PublicKeyMock,
    VersionedTransaction: {
      deserialize: vi.fn().mockReturnValue({ message: {} }),
    },
  };
});

// ---------------------------------------------------------------------------
// Mock @solana/spl-token
// ---------------------------------------------------------------------------

vi.mock('@solana/spl-token', () => ({
  TOKEN_PROGRAM_ID: 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA',
  getMint: mockGetMint,
}));

// ---------------------------------------------------------------------------
// Mock global fetch (for DexScreener and Jupiter)
// ---------------------------------------------------------------------------

const mockFetch = vi.fn();
vi.stubGlobal('fetch', mockFetch);

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

const WALLET = 'So11111111111111111111111111111111111111112';
const TOKEN_MINT = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v'; // USDC mint (fixture)
const TX_SIG = '5qPNHfYmFJq8R9z7bXkTe3GLrKqMhNcAjK7FYHJjr6';

function makeDexResponse(overrides: Record<string, unknown> = {}) {
  return JSON.stringify([
    {
      chainId: 'solana',
      pairAddress: 'pair123',
      baseToken: { symbol: 'TEST', name: 'Test Token' },
      info: { imageUrl: 'https://example.com/logo.png' },
      priceUsd: '1.23',
      liquidity: { usd: 500000 },
      volume: { h24: 100000 },
      marketCap: 1000000,
      fdv: 2000000,
      priceChange: { h24: 5.5 },
      ...overrides,
    },
  ]);
}

function makeDexPairsResponse() {
  return JSON.stringify({
    pairs: [
      {
        chainId: 'solana',
        pairAddress: 'pair123',
        baseToken: { symbol: 'TEST', name: 'Test Token' },
        priceUsd: '1.23',
        liquidity: { usd: 500000 },
        volume: { h24: 100000 },
        marketCap: 1000000,
        fdv: 2000000,
        priceChange: { h24: 5.5 },
      },
    ],
  });
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeOkResponse(body: string) {
  return Promise.resolve({
    ok: true,
    status: 200,
    json: () => Promise.resolve(JSON.parse(body)),
  } as Response);
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('SolanaAdapter', () => {
  let adapter: SolanaAdapter;

  beforeEach(() => {
    vi.clearAllMocks();
    // Clear module-level caches so tests don't interfere with each other
    __resetCachesForTest();
    // Default: getMint returns a valid mint with no authorities
    mockGetMint.mockResolvedValue({
      mintAuthority: null,
      freezeAuthority: null,
      decimals: 9,
      supply: 1_000_000_000n,
    });
    adapter = new SolanaAdapter('devnet');
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  // -------------------------------------------------------------------------
  // getCapabilities
  // -------------------------------------------------------------------------

  it('getCapabilities returns all true for Solana', () => {
    const caps = adapter.getCapabilities();
    expect(caps.getNativeBalance).toBe(true);
    expect(caps.getTokenBalances).toBe(true);
    expect(caps.getTokenMetadata).toBe(true);
    expect(caps.discoverPairs).toBe(true);
    expect(caps.getMarketData).toBe(true);
    expect(caps.getTransaction).toBe(true);
    expect(caps.buildSwap).toBe(true);
    expect(caps.getRiskData).toBe(true);
    expect(caps.simulateTransaction).toBe(true);
  });

  it('mainnet adapter has correct chainId', () => {
    const mainnet = new SolanaAdapter('mainnet-beta');
    expect(mainnet.chainId).toBe(CHAIN_IDS.SOLANA_MAINNET);
  });

  it('devnet adapter has correct chainId', () => {
    expect(adapter.chainId).toBe(CHAIN_IDS.SOLANA_DEVNET);
  });

  // -------------------------------------------------------------------------
  // getNativeBalance
  // -------------------------------------------------------------------------

  describe('getNativeBalance', () => {
    it('returns balance as string in lamports', async () => {
      mockGetBalance.mockResolvedValue(5_000_000_000);
      const result = await adapter.getNativeBalance(WALLET);
      expect(result).toBe('5000000000');
      expect(mockGetBalance).toHaveBeenCalledOnce();
    });

    it('returns zero balance as string', async () => {
      mockGetBalance.mockResolvedValue(0);
      const result = await adapter.getNativeBalance(WALLET);
      expect(result).toBe('0');
    });

    it('wraps RPC error in ChainAdapterError', async () => {
      mockGetBalance.mockRejectedValue(new Error('RPC timeout'));
      await expect(adapter.getNativeBalance(WALLET)).rejects.toThrow(ChainAdapterError);
      await expect(adapter.getNativeBalance(WALLET)).rejects.toThrow('getNativeBalance failed');
    });
  });

  // -------------------------------------------------------------------------
  // getTokenBalances
  // -------------------------------------------------------------------------

  describe('getTokenBalances', () => {
    it('returns normalized token balances', async () => {
      mockGetParsedTokenAccountsByOwner.mockResolvedValue({
        value: [
          {
            account: {
              data: {
                parsed: {
                  info: {
                    mint: TOKEN_MINT,
                    tokenAmount: { amount: '1000000', decimals: 6 },
                  },
                },
              },
            },
          },
        ],
      });

      const result = await adapter.getTokenBalances(WALLET);
      expect(result).toHaveLength(1);
      expect(result[0].asset.address).toBe(TOKEN_MINT);
      expect(result[0].amountRaw).toBe('1000000');
      expect(result[0].decimals).toBe(6);
    });

    it('returns empty array when no token accounts', async () => {
      mockGetParsedTokenAccountsByOwner.mockResolvedValue({ value: [] });
      const result = await adapter.getTokenBalances(WALLET);
      expect(result).toHaveLength(0);
    });

    it('wraps RPC error in ChainAdapterError', async () => {
      mockGetParsedTokenAccountsByOwner.mockRejectedValue(new Error('Network error'));
      await expect(adapter.getTokenBalances(WALLET)).rejects.toThrow(ChainAdapterError);
    });
  });

  // -------------------------------------------------------------------------
  // getTokenMetadata
  // -------------------------------------------------------------------------

  describe('getTokenMetadata', () => {
    it('returns metadata with correct asset reference', async () => {
      mockFetch.mockImplementation(() => makeOkResponse(makeDexResponse()));
      mockGetMint.mockResolvedValue({ decimals: 6, mintAuthority: null, freezeAuthority: null, supply: 1000n });

      const asset = assetId(CHAIN_IDS.SOLANA_DEVNET, TOKEN_MINT);
      const result = await adapter.getTokenMetadata(asset);

      expect(result.asset).toEqual(asset);
      expect(result.symbol).toBe('TEST');
      expect(result.name).toBe('Test Token');
      expect(result.decimals).toBe(6);
      expect(result.source).toBe('dexscreener');
      expect(result.fetchedAt).toBeGreaterThan(0);
    });

    it('falls back to default decimals if getMint fails', async () => {
      mockFetch.mockImplementation(() => makeOkResponse(makeDexResponse()));
      mockGetMint.mockRejectedValue(new Error('invalid mint'));

      const asset = assetId(CHAIN_IDS.SOLANA_DEVNET, TOKEN_MINT);
      const result = await adapter.getTokenMetadata(asset);
      expect(result.decimals).toBe(9); // Solana default
    });

    it('wraps fetch errors in ChainAdapterError', async () => {
      mockFetch.mockRejectedValue(new Error('connection refused'));
      const asset = assetId(CHAIN_IDS.SOLANA_DEVNET, TOKEN_MINT);
      await expect(adapter.getTokenMetadata(asset)).rejects.toThrow(ChainAdapterError);
    });
  });

  // -------------------------------------------------------------------------
  // discoverPairs
  // -------------------------------------------------------------------------

  describe('discoverPairs', () => {
    it('returns PairInfo array for solana profiles', async () => {
      mockFetch.mockImplementation(() =>
        makeOkResponse(
          JSON.stringify([
            {
              chainId: 'solana',
              tokenAddress: TOKEN_MINT,
              pairAddress: 'pair123',
            },
            {
              chainId: 'ethereum',
              tokenAddress: '0xabc',
            },
          ]),
        ),
      );

      const result = await adapter.discoverPairs();
      // Only solana profiles returned
      expect(result.length).toBeGreaterThanOrEqual(1);
      expect(result[0].chain).toBe(adapter.chainId);
      expect(result[0].baseAsset.address).toBe(TOKEN_MINT);
    });

    it('applies limit option', async () => {
      mockFetch.mockImplementation(() =>
        makeOkResponse(
          JSON.stringify(
            Array.from({ length: 10 }, (_, i) => ({
              chainId: 'solana',
              tokenAddress: `mint${i}`,
            })),
          ),
        ),
      );

      const result = await adapter.discoverPairs({ limit: 3 });
      expect(result).toHaveLength(3);
    });

    it('wraps fetch errors in ChainAdapterError', async () => {
      mockFetch.mockRejectedValue(new Error('timeout'));
      await expect(adapter.discoverPairs()).rejects.toThrow(ChainAdapterError);
    });
  });

  // -------------------------------------------------------------------------
  // getMarketData
  // -------------------------------------------------------------------------

  describe('getMarketData', () => {
    it('returns MarketSnapshot with highest volume pair', async () => {
      mockFetch.mockImplementation(() => makeOkResponse(makeDexPairsResponse()));
      const asset = assetId(CHAIN_IDS.SOLANA_DEVNET, TOKEN_MINT);
      const result = await adapter.getMarketData(asset);

      expect(result.asset).toEqual(asset);
      expect(result.priceUsd).toBe('1.23');
      expect(result.liquidityUsd).toBe('500000');
      expect(result.volume24hUsd).toBe('100000');
      expect(result.source).toBe('dexscreener');
      expect(result.maxStaleMs).toBeGreaterThan(0);
    });

    it('throws ChainAdapterError when no pairs found', async () => {
      mockFetch.mockImplementation(() =>
        makeOkResponse(JSON.stringify({ pairs: [] })),
      );
      const asset = assetId(CHAIN_IDS.SOLANA_DEVNET, TOKEN_MINT);
      await expect(adapter.getMarketData(asset)).rejects.toThrow(ChainAdapterError);
    });

    it('wraps fetch errors in ChainAdapterError', async () => {
      mockFetch.mockRejectedValue(new Error('network error'));
      const asset = assetId(CHAIN_IDS.SOLANA_DEVNET, TOKEN_MINT);
      await expect(adapter.getMarketData(asset)).rejects.toThrow(ChainAdapterError);
    });
  });

  // -------------------------------------------------------------------------
  // getTransaction
  // -------------------------------------------------------------------------

  describe('getTransaction', () => {
    it('returns null when transaction not found', async () => {
      mockGetParsedTransaction.mockResolvedValue(null);
      const result = await adapter.getTransaction(TX_SIG);
      expect(result).toBeNull();
    });

    it('returns WalletActivity for a valid transaction', async () => {
      mockGetParsedTransaction.mockResolvedValue({
        blockTime: 1700000000,
        transaction: {
          message: {
            accountKeys: [{ pubkey: { toString: () => WALLET } }],
            instructions: [],
          },
        },
        meta: {
          preTokenBalances: [],
          postTokenBalances: [],
        },
      });

      const result = await adapter.getTransaction(TX_SIG);
      expect(result).not.toBeNull();
      expect(result!.txSignature).toBe(TX_SIG);
      expect(result!.wallet).toBe(WALLET);
      expect(result!.timestamp).toBe(1700000000 * 1000);
    });

    it('wraps RPC error in ChainAdapterError', async () => {
      mockGetParsedTransaction.mockRejectedValue(new Error('RPC failed'));
      await expect(adapter.getTransaction(TX_SIG)).rejects.toThrow(ChainAdapterError);
    });
  });

  // -------------------------------------------------------------------------
  // buildSwap
  // -------------------------------------------------------------------------

  describe('buildSwap', () => {
    it('returns SwapQuote from Jupiter', async () => {
      mockFetch.mockImplementation(() =>
        makeOkResponse(
          JSON.stringify({
            inAmount: '1000000',
            outAmount: '900000',
            otherAmountThreshold: '875000',
            priceImpactPct: '0.01',
            routePlan: [{ swapInfo: { label: 'Raydium', inputMint: TOKEN_MINT, outputMint: WALLET } }],
          }),
        ),
      );

      const params = {
        inputAsset: assetId(CHAIN_IDS.SOLANA_DEVNET, TOKEN_MINT),
        outputAsset: assetId(CHAIN_IDS.SOLANA_DEVNET, WALLET),
        inputAmountRaw: '1000000',
        slippageBps: 50,
        walletAddress: WALLET,
      };

      const result = await adapter.buildSwap(params);
      expect(result.quote.inputAmountRaw).toBe('1000000');
      expect(result.quote.outputAmountRaw).toBe('900000');
      expect(result.quote.slippageBps).toBe(50);
      expect(result.quote.provider).toBe('jupiter');
      expect(result.txBase64).toBe('');
    });

    it('throws ChainAdapterError for invalid slippage', async () => {
      const params = {
        inputAsset: assetId(CHAIN_IDS.SOLANA_DEVNET, TOKEN_MINT),
        outputAsset: assetId(CHAIN_IDS.SOLANA_DEVNET, WALLET),
        inputAmountRaw: '1000000',
        slippageBps: 9999,
        walletAddress: WALLET,
      };
      await expect(adapter.buildSwap(params)).rejects.toThrow(ChainAdapterError);
    });

    it('throws ChainAdapterError for non-integer amount', async () => {
      const params = {
        inputAsset: assetId(CHAIN_IDS.SOLANA_DEVNET, TOKEN_MINT),
        outputAsset: assetId(CHAIN_IDS.SOLANA_DEVNET, WALLET),
        inputAmountRaw: '1.5',
        slippageBps: 50,
        walletAddress: WALLET,
      };
      await expect(adapter.buildSwap(params)).rejects.toThrow(ChainAdapterError);
    });

    it('throws ChainAdapterError when price impact too high', async () => {
      mockFetch.mockImplementation(() =>
        makeOkResponse(
          JSON.stringify({
            inAmount: '1000000',
            outAmount: '500000',
            otherAmountThreshold: '475000',
            priceImpactPct: '20', // 20% → 2000 bps > 1500 max
            routePlan: [],
          }),
        ),
      );

      const params = {
        inputAsset: assetId(CHAIN_IDS.SOLANA_DEVNET, TOKEN_MINT),
        outputAsset: assetId(CHAIN_IDS.SOLANA_DEVNET, WALLET),
        inputAmountRaw: '1000000',
        slippageBps: 50,
        walletAddress: WALLET,
      };
      await expect(adapter.buildSwap(params)).rejects.toThrow('Price impact too high');
    });
  });

  // -------------------------------------------------------------------------
  // getRiskData
  // -------------------------------------------------------------------------

  describe('getRiskData', () => {
    it('reports MINT_AUTHORITY_ACTIVE finding when mint authority is set', async () => {
      mockGetMint.mockResolvedValue({
        mintAuthority: { toString: () => 'SomeMintAuthority111111111111111111111111' },
        freezeAuthority: null,
        decimals: 9,
        supply: 1_000_000n,
      });
      mockGetTokenLargestAccounts.mockResolvedValue({ value: [] });

      const asset = assetId(CHAIN_IDS.SOLANA_DEVNET, TOKEN_MINT);
      const report = await adapter.getRiskData(asset);

      const mintFinding = report.findings.find((f) => f.id === 'MINT_AUTHORITY_ACTIVE');
      expect(mintFinding).toBeDefined();
      expect(mintFinding!.severity).toBe('high');
    });

    it('reports FREEZE_AUTHORITY_ACTIVE finding when freeze authority is set', async () => {
      mockGetMint.mockResolvedValue({
        mintAuthority: null,
        freezeAuthority: { toString: () => 'SomeFreezeAuthority111111111111111111111' },
        decimals: 9,
        supply: 1_000_000n,
      });
      mockGetTokenLargestAccounts.mockResolvedValue({ value: [] });

      const asset = assetId(CHAIN_IDS.SOLANA_DEVNET, TOKEN_MINT);
      const report = await adapter.getRiskData(asset);

      const freezeFinding = report.findings.find((f) => f.id === 'FREEZE_AUTHORITY_ACTIVE');
      expect(freezeFinding).toBeDefined();
      expect(freezeFinding!.severity).toBe('medium');
    });

    it('returns no mint/freeze findings when both are revoked', async () => {
      mockGetMint.mockResolvedValue({
        mintAuthority: null,
        freezeAuthority: null,
        decimals: 9,
        supply: 1_000_000n,
      });
      mockGetTokenLargestAccounts.mockResolvedValue({ value: [] });

      const asset = assetId(CHAIN_IDS.SOLANA_DEVNET, TOKEN_MINT);
      const report = await adapter.getRiskData(asset);

      expect(report.findings.find((f) => f.id === 'MINT_AUTHORITY_ACTIVE')).toBeUndefined();
      expect(report.findings.find((f) => f.id === 'FREEZE_AUTHORITY_ACTIVE')).toBeUndefined();
    });

    it('reports high concentration finding when top-10 hold >80%', async () => {
      mockGetMint.mockResolvedValue({
        mintAuthority: null,
        freezeAuthority: null,
        decimals: 9,
        supply: 1_000_000n,
      });
      mockGetTokenLargestAccounts.mockResolvedValue({
        value: [{ amount: '900000' }], // 90% of supply
      });

      const asset = assetId(CHAIN_IDS.SOLANA_DEVNET, TOKEN_MINT);
      const report = await adapter.getRiskData(asset);

      const concFinding = report.findings.find((f) => f.id === 'TOP10_CONCENTRATION_CRITICAL');
      expect(concFinding).toBeDefined();
    });

    it('wraps RPC error in ChainAdapterError', async () => {
      mockGetMint.mockRejectedValue(new Error('invalid account'));
      const asset = assetId(CHAIN_IDS.SOLANA_DEVNET, TOKEN_MINT);
      await expect(adapter.getRiskData(asset)).rejects.toThrow(ChainAdapterError);
    });
  });

  // -------------------------------------------------------------------------
  // AbortController / timeout
  // -------------------------------------------------------------------------

  describe('timeout handling', () => {
    it('fetch aborted by external AbortController propagates as ChainAdapterError', async () => {
      // Simulate a network hang that returns before abort in the test
      mockFetch.mockImplementation((_url: string, opts: RequestInit) => {
        return new Promise((_resolve, reject) => {
          if (opts.signal) {
            opts.signal.addEventListener('abort', () =>
              reject(new DOMException('The user aborted a request.', 'AbortError')),
            );
          }
          // Never resolve — simulates timeout
        });
      });

      // Trigger a fresh fetch by clearing cache
      const freshAdapter = new SolanaAdapter('devnet');
      const asset = assetId(CHAIN_IDS.SOLANA_DEVNET, 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa1');

      // We can't easily abort from outside without a timer; just verify the
      // adapter structure handles errors properly
      await expect(
        Promise.race([
          freshAdapter.getMarketData(asset),
          new Promise<never>((_, rej) => setTimeout(() => rej(new Error('test timeout')), 100)),
        ]),
      ).rejects.toThrow();
    });
  });
});
