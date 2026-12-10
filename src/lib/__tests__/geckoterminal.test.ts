/**
 * Tests for src/lib/providers/adapters/geckoterminal.ts
 *
 * Uses vitest vi.stubGlobal to mock fetch.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { fetchOHLCV, _resetCircuit } from '../providers/adapters/geckoterminal';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeOhlcvResponse(rows: number[][]) {
  return {
    data: {
      id: 'solana_HJPjoWUrhoZzkNfRpHuieeFk9WcZWjwy6PBjZ81ngndJ_1h',
      type: 'ohlcv_candles',
      attributes: {
        ohlcv_list: rows,
      },
    },
  };
}

const NOW_SEC = Math.floor(Date.now() / 1000);

const SAMPLE_ROWS = [
  [NOW_SEC - 3600, 1.0, 1.1, 0.9, 1.05, 50000],
  [NOW_SEC - 7200, 0.95, 1.0, 0.92, 1.0, 45000],
  [NOW_SEC,        1.05, 1.15, 1.02, 1.1, 60000],
];

function mockFetch(response: unknown, status = 200) {
  return vi.fn().mockResolvedValue({
    ok: status >= 200 && status < 300,
    status,
    json: async () => response,
  });
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('fetchOHLCV', () => {
  beforeEach(() => {
    _resetCircuit();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('returns ok status with parsed candles', async () => {
    vi.stubGlobal('fetch', mockFetch(makeOhlcvResponse(SAMPLE_ROWS)));

    const result = await fetchOHLCV('TEST_POOL', '1h', 10);

    expect(result.status).toBe('ok');
    expect(result.data).not.toBeNull();
    expect(result.data!.length).toBe(3);
    // timestamps are in ms
    expect(result.data![0].timestamp).toBe((NOW_SEC - 3600) * 1000);
    expect(result.data![0].open).toBe('1');
    expect(result.data![0].volume).toBe('50000');
  });

  it('attaches provenance with providerId=geckoterminal', async () => {
    vi.stubGlobal('fetch', mockFetch(makeOhlcvResponse(SAMPLE_ROWS)));

    const result = await fetchOHLCV('TEST_POOL', '1h', 10);

    expect(result.provenance[0]?.providerId).toBe('geckoterminal');
  });

  it('returns unavailable on 429 (no retry)', async () => {
    const spy = vi.fn().mockResolvedValue({ ok: false, status: 429, json: async () => ({}) });
    vi.stubGlobal('fetch', spy);

    const result = await fetchOHLCV('TEST_POOL', '1h', 10);

    expect(result.status).toBe('unavailable');
    // Should NOT retry on 429 — called only once
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it('returns error on invalid response shape', async () => {
    vi.stubGlobal('fetch', mockFetch({ invalid: 'shape' }));

    const result = await fetchOHLCV('TEST_POOL', '1h', 10);

    expect(result.status).toBe('error');
    expect(result.data).toBeNull();
  });

  it('returns unavailable when circuit is open', async () => {
    // Force circuit open by exhausting threshold
    vi.stubGlobal(
      'fetch',
      vi.fn().mockRejectedValue(new Error('network error')),
    );

    // Fail 5 times to open circuit
    for (let i = 0; i < 5; i++) {
      await fetchOHLCV('TEST_POOL', '1h', 10);
    }

    // Now circuit should be open — reset fetch to a working mock
    vi.stubGlobal('fetch', mockFetch(makeOhlcvResponse(SAMPLE_ROWS)));
    const result = await fetchOHLCV('TEST_POOL', '1h', 10);

    // Circuit open → unavailable without calling fetch
    expect(result.status).toBe('unavailable');
    expect(result.warnings[0]).toContain('circuit breaker');
  });

  it('returns unavailable on network failure', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('connection refused')));

    const result = await fetchOHLCV('TEST_POOL', '1h', 10);
    expect(result.status).toBe('unavailable');
    expect(result.data).toBeNull();
  });

  it('never returns fake candles on failure', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('timeout')));

    const result = await fetchOHLCV('TEST_POOL', '1h', 10);
    expect(result.data).toBeNull();
  });
});
