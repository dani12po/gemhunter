/**
 * Tests for the quote fetch core used by useSwapQuote
 * (mocked global fetch — no network).
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  buildQuoteUrl,
  fetchSwapQuote,
  priceImpactPct,
  routeLabels,
  type SwapQuote,
} from '@/lib/swap/quote';

const INPUT = 'So11111111111111111111111111111111111111112';
const OUTPUT = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';

const mockQuote: SwapQuote = {
  inputMint: INPUT,
  inAmount: '1000000000',
  outputMint: OUTPUT,
  outAmount: '25000000',
  otherAmountThreshold: '24800000',
  swapMode: 'ExactIn',
  slippageBps: 50,
  priceImpactPct: '0.12',
  routePlan: [{ swapInfo: { label: 'Raydium' } }, { swapInfo: { label: 'Orca' } }],
  feesApplied: true,
};

describe('buildQuoteUrl', () => {
  it('builds the proxy URL with the required params', () => {
    const url = buildQuoteUrl({
      inputMint: INPUT,
      outputMint: OUTPUT,
      rawAmount: '1000000000',
      slippageBps: 50,
    });
    expect(url).toContain('/api/jupiter/quote?');
    expect(url).toContain(`inputMint=${INPUT}`);
    expect(url).toContain(`outputMint=${OUTPUT}`);
    expect(url).toContain('amount=1000000000');
    expect(url).toContain('slippageBps=50');
  });

  it('NEVER includes client-supplied platformFeeBps or feeAccount (GH-S03)', () => {
    const url = buildQuoteUrl({
      inputMint: INPUT,
      outputMint: OUTPUT,
      rawAmount: '1000',
    });
    expect(url).not.toContain('platformFeeBps');
    expect(url).not.toContain('feeAccount');
  });

  it('omits slippageBps when not provided', () => {
    const url = buildQuoteUrl({ inputMint: INPUT, outputMint: OUTPUT, rawAmount: '1000' });
    expect(url).not.toContain('slippageBps');
  });
});

describe('fetchSwapQuote (mocked fetch)', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn());
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('returns the parsed quote on success', async () => {
    (fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
      ok: true,
      status: 200,
      statusText: 'OK',
      json: async () => mockQuote,
    });
    const q = await fetchSwapQuote({
      inputMint: INPUT,
      outputMint: OUTPUT,
      rawAmount: '1000000000',
      slippageBps: 50,
    });
    expect(q.outAmount).toBe('25000000');
    expect(q.feesApplied).toBe(true);
    const calledUrl = (fetch as ReturnType<typeof vi.fn>).mock.calls[0][0] as string;
    expect(calledUrl).toContain('/api/jupiter/quote');
    expect(calledUrl).not.toContain('platformFeeBps');
  });

  it('maps "no route" errors to a friendly message', async () => {
    (fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
      ok: false,
      status: 400,
      statusText: 'Bad Request',
      json: async () => ({ error: 'No route found' }),
    });
    await expect(
      fetchSwapQuote({ inputMint: INPUT, outputMint: OUTPUT, rawAmount: '1000' }),
    ).rejects.toThrow('No swap route found');
  });

  it('maps 429 to a rate-limit message', async () => {
    (fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
      ok: false,
      status: 429,
      statusText: 'Too Many Requests',
      json: async () => ({ error: 'rate_limit_exceeded' }),
    });
    await expect(
      fetchSwapQuote({ inputMint: INPUT, outputMint: OUTPUT, rawAmount: '1000' }),
    ).rejects.toThrow('Too many requests');
  });

  it('throws a generic message when the body is missing', async () => {
    (fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
      ok: false,
      status: 502,
      statusText: 'Bad Gateway',
      json: async () => null,
    });
    await expect(
      fetchSwapQuote({ inputMint: INPUT, outputMint: OUTPUT, rawAmount: '1000' }),
    ).rejects.toThrow('Could not fetch a quote');
  });

  it('rejects a 200 response without outAmount', async () => {
    (fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
      ok: true,
      status: 200,
      statusText: 'OK',
      json: async () => ({}),
    });
    await expect(
      fetchSwapQuote({ inputMint: INPUT, outputMint: OUTPUT, rawAmount: '1000' }),
    ).rejects.toThrow('Could not fetch a quote');
  });
});

describe('quote helpers', () => {
  it('priceImpactPct parses the string and tolerates bad input', () => {
    expect(priceImpactPct(mockQuote)).toBeCloseTo(0.12);
    expect(priceImpactPct(null)).toBe(0);
    expect(priceImpactPct({ ...mockQuote, priceImpactPct: 'n/a' })).toBe(0);
  });

  it('routeLabels joins plan labels with arrows', () => {
    expect(routeLabels(mockQuote)).toBe('Raydium → Orca');
    expect(routeLabels(null)).toBe('—');
    expect(routeLabels({ ...mockQuote, routePlan: [] })).toBe('—');
  });
});
