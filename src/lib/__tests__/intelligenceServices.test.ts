/**
 * Intelligence services unit tests (Phase 06).
 *
 * Tests for tokenService.getTokenDetails and walletService.getWalletBalances.
 * Both mock the underlying Solana adapter to avoid network calls.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

// ─── Mock getSolanaAdapter before importing services ─────────────────────────
vi.mock('../chain/solana', () => ({
  getSolanaAdapter: vi.fn(),
}));

import { getSolanaAdapter } from '../chain/solana';
import { getTokenDetails, getTokenRiskReport } from '../intelligence/services/tokenService';
import { getWalletBalances } from '../intelligence/services/walletService';

const VALID_SOLANA = 'So11111111111111111111111111111111111111112';
const EVM_ADDRESS = '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045';
const INVALID_ADDRESS = 'not-an-address';

// ─── tokenService.getTokenDetails ────────────────────────────────────────────

describe('tokenService.getTokenDetails', () => {
  const mockAdapter = {
    getTokenMetadata: vi.fn(),
    getMarketData: vi.fn(),
    getRiskData: vi.fn(),
  };

  beforeEach(() => {
    vi.mocked(getSolanaAdapter).mockReturnValue(mockAdapter as unknown as ReturnType<typeof getSolanaAdapter>);
    vi.clearAllMocks();
  });

  it('returns error result for invalid address', async () => {
    const result = await getTokenDetails(INVALID_ADDRESS);
    expect(result.status).toBe('error');
    expect(result.data).toBeNull();
  });

  it('returns error result for EVM address', async () => {
    const result = await getTokenDetails(EVM_ADDRESS);
    expect(result.status).toBe('error');
    expect(result.data).toBeNull();
  });

  it('returns ok result with provenance for valid Solana address', async () => {
    const fakeMetadata = { symbol: 'SOL', name: 'Wrapped SOL', decimals: 9, source: 'dexscreener', fetchedAt: Date.now(), asset: { chain: 'solana:mainnet-beta', address: VALID_SOLANA } };
    const fakeMarket = { priceUsd: '100.0', liquidityUsd: '1000000', volume24hUsd: '500000', source: 'dexscreener', timestamp: Date.now(), maxStaleMs: 60000, asset: { chain: 'solana:mainnet-beta', address: VALID_SOLANA } };

    mockAdapter.getTokenMetadata.mockResolvedValue(fakeMetadata);
    mockAdapter.getMarketData.mockResolvedValue(fakeMarket);

    const result = await getTokenDetails(VALID_SOLANA);

    expect(result.status).toBe('ok');
    expect(result.data).not.toBeNull();
    expect(result.data?.metadata).toEqual(fakeMetadata);
    expect(result.data?.market).toEqual(fakeMarket);
    expect(result.provenance.length).toBeGreaterThan(0);
    expect(result.provenance[0]?.providerId).toBe('dexscreener');
    expect(typeof result.provenance[0]?.fetchedAt).toBe('number');
    expect(result.missingFields).toHaveLength(0);
  });

  it('returns error result when adapter throws', async () => {
    mockAdapter.getTokenMetadata.mockRejectedValue(new Error('RPC timeout'));
    mockAdapter.getMarketData.mockResolvedValue({});

    const result = await getTokenDetails(VALID_SOLANA);

    expect(result.status).toBe('error');
    expect(result.data).toBeNull();
    expect(result.warnings[0]).toContain('RPC timeout');
  });
});

// ─── tokenService.getTokenRiskReport ─────────────────────────────────────────

describe('tokenService.getTokenRiskReport', () => {
  const mockAdapter = {
    getTokenMetadata: vi.fn(),
    getMarketData: vi.fn(),
    getRiskData: vi.fn(),
  };

  beforeEach(() => {
    vi.mocked(getSolanaAdapter).mockReturnValue(mockAdapter as unknown as ReturnType<typeof getSolanaAdapter>);
    vi.clearAllMocks();
  });

  it('returns error result for invalid address', async () => {
    const result = await getTokenRiskReport(INVALID_ADDRESS);
    expect(result.status).toBe('error');
    expect(result.data).toBeNull();
  });

  it('returns ok result with provenance for valid address', async () => {
    const fakeReport = {
      asset: { chain: 'solana:mainnet-beta', address: VALID_SOLANA },
      findings: [],
      overallSeverity: 'info',
      generatedAt: Date.now(),
      sources: ['solana-rpc'],
      missingData: [],
    };
    mockAdapter.getRiskData.mockResolvedValue(fakeReport);

    const result = await getTokenRiskReport(VALID_SOLANA);

    expect(result.status).toBe('ok');
    expect(result.data).toEqual(fakeReport);
    expect(result.provenance[0]?.providerId).toBe('solana-rpc');
  });

  it('returns partial when report has missingData', async () => {
    const fakeReport = {
      asset: { chain: 'solana:mainnet-beta', address: VALID_SOLANA },
      findings: [],
      overallSeverity: 'info',
      generatedAt: Date.now(),
      sources: ['solana-rpc'],
      missingData: ['liquidityLock'],
    };
    mockAdapter.getRiskData.mockResolvedValue(fakeReport);

    const result = await getTokenRiskReport(VALID_SOLANA);

    expect(result.status).toBe('partial');
    expect(result.missingFields).toContain('liquidityLock');
  });
});

// ─── walletService.getWalletBalances ─────────────────────────────────────────

describe('walletService.getWalletBalances', () => {
  const mockAdapter = {
    getNativeBalance: vi.fn(),
    getTokenBalances: vi.fn(),
  };

  beforeEach(() => {
    vi.mocked(getSolanaAdapter).mockReturnValue(mockAdapter as unknown as ReturnType<typeof getSolanaAdapter>);
    vi.clearAllMocks();
  });

  it('returns error result for EVM address', async () => {
    const result = await getWalletBalances(EVM_ADDRESS);
    expect(result.status).toBe('error');
    expect(result.data).toBeNull();
    expect(result.warnings[0]).toMatch(/not yet supported/i);
  });

  it('returns error result for invalid address', async () => {
    const result = await getWalletBalances(INVALID_ADDRESS);
    expect(result.status).toBe('error');
    expect(result.data).toBeNull();
    expect(result.warnings[0]).toMatch(/invalid/i);
  });

  it('never calls adapter for EVM address', async () => {
    await getWalletBalances(EVM_ADDRESS);
    expect(mockAdapter.getNativeBalance).not.toHaveBeenCalled();
    expect(mockAdapter.getTokenBalances).not.toHaveBeenCalled();
  });

  it('returns ok ProviderResult with provenance for Solana address', async () => {
    mockAdapter.getNativeBalance.mockResolvedValue('1000000000');
    mockAdapter.getTokenBalances.mockResolvedValue([
      { asset: { chain: 'solana:mainnet-beta', address: 'tokenMint1' }, amountRaw: '500', decimals: 6 },
    ]);

    const result = await getWalletBalances(VALID_SOLANA);

    expect(result.status).toBe('ok');
    expect(result.data).not.toBeNull();
    expect(result.data?.nativeBalance).toBe('1000000000');
    expect(result.data?.tokens).toHaveLength(1);
    expect(result.provenance.length).toBeGreaterThan(0);
    expect(result.provenance[0]?.providerId).toBe('solana-rpc');
  });

  it('returns error result when adapter throws', async () => {
    mockAdapter.getNativeBalance.mockRejectedValue(new Error('Connection refused'));
    mockAdapter.getTokenBalances.mockResolvedValue([]);

    const result = await getWalletBalances(VALID_SOLANA);

    expect(result.status).toBe('error');
    expect(result.data).toBeNull();
    expect(result.warnings[0]).toContain('Connection refused');
  });
});
