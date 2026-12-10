/**
 * Terminal workspace tests (P05):
 * - scheduler pauses when document.hidden
 * - scheduler backoff on 429 (interval doubles)
 * - layout storage: corrupt JSON → Scalper fallback
 * - threshold alert evaluator
 * - holder concentration math (BigInt basis points, no float drift)
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createScheduler } from '@/lib/terminal/scheduler';
import { computeConcentration, bpsToPercentString } from '@/lib/terminal/holders';
import { evaluateThresholdAlert } from '@/lib/terminal/alerts';

// ── Scheduler ───────────────────────────────────────────────────────────────

describe('terminal scheduler', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('schedulerPausesWhenHidden: no fetch while document.hidden', async () => {
    vi.stubGlobal('document', { hidden: true, addEventListener: () => {} });
    const fetchFn = vi.fn(async () => 0);
    const scheduler = createScheduler();

    scheduler.register('test:task', fetchFn, 1000);
    await vi.advanceTimersByTimeAsync(5000);

    expect(fetchFn).not.toHaveBeenCalled();
    scheduler.destroy();
  });

  it('schedulerPausesWhenHidden: fetches resume when not hidden', async () => {
    vi.stubGlobal('document', { hidden: false, addEventListener: () => {} });
    const fetchFn = vi.fn(async () => 0);
    const scheduler = createScheduler();

    scheduler.register('test:task', fetchFn, 1000);
    await vi.advanceTimersByTimeAsync(1500);
    expect(fetchFn).toHaveBeenCalled();
    scheduler.destroy();
  });

  it('schedulerBackoffOn429: interval doubles after 429 response', async () => {
    vi.stubGlobal('document', { hidden: false, addEventListener: () => {} });
    const fetchFn = vi.fn(async () => 429);
    const scheduler = createScheduler();

    scheduler.register('test:task', fetchFn, 1000);

    // First tick fires at base interval and returns 429
    await vi.advanceTimersByTimeAsync(1000);
    expect(fetchFn).toHaveBeenCalledTimes(1);
    expect(scheduler.currentInterval('test:task')).toBe(2000);

    // Base interval passes — no fetch (backed off to 2×)
    await vi.advanceTimersByTimeAsync(1000);
    expect(fetchFn).toHaveBeenCalledTimes(1);

    // Full doubled interval passes — fetch runs again
    await vi.advanceTimersByTimeAsync(1000);
    expect(fetchFn).toHaveBeenCalledTimes(2);

    // Cap at 5 minutes
    expect(scheduler.currentInterval('test:task')).toBeLessThanOrEqual(5 * 60 * 1000);
    scheduler.destroy();
  });

  it('scheduler resets to base interval after success', async () => {
    vi.stubGlobal('document', { hidden: false, addEventListener: () => {} });
    let status = 429;
    const fetchFn = vi.fn(async () => {
      const s = status;
      status = 0; // next call succeeds
      return s;
    });
    const scheduler = createScheduler();

    scheduler.register('test:task', fetchFn, 1000);

    await vi.advanceTimersByTimeAsync(1000);
    expect(scheduler.currentInterval('test:task')).toBe(2000); // after 429

    await vi.advanceTimersByTimeAsync(2000);
    expect(scheduler.currentInterval('test:task')).toBe(1000); // reset after success
    scheduler.destroy();
  });

  it('scheduler caps concurrent fetches at 3', async () => {
    vi.stubGlobal('document', { hidden: false, addEventListener: () => {} });
    const scheduler = createScheduler();
    let inFlight = 0;
    let peak = 0;

    const fetchFn = async () => {
      inFlight++;
      peak = Math.max(peak, inFlight);
      await new Promise((r) => setTimeout(r, 500));
      inFlight--;
      return 0;
    };

    scheduler.register('a', fetchFn, 50);
    scheduler.register('b', fetchFn, 50);
    scheduler.register('c', fetchFn, 50);
    scheduler.register('d', fetchFn, 50);
    scheduler.register('e', fetchFn, 50);

    await vi.advanceTimersByTimeAsync(100);
    await Promise.resolve(); // flush microtasks

    expect(peak).toBeLessThanOrEqual(3);
    scheduler.destroy();
  });
});

// ── Layout storage ───────────────────────────────────────────────────────────

describe('terminal layout storage', () => {
  const LAYOUT_KEY = 'gem_terminal_layout';

  async function importLayout() {
    return import('@/lib/terminal/layout');
  }

  beforeEach(() => {
    const store = new Map<string, string>();
    vi.stubGlobal('window', {}); // forces storage.ts onto the localStorage path
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  it('layoutStorageMigration: corrupt JSON → fallback to Scalper preset', async () => {
    const { TERMINAL_PRESETS } = await importLayout();
    localStorage.setItem(LAYOUT_KEY, '{ this is not valid json');

    const layoutMod = await importLayout();
    const layout = layoutMod.loadTerminalLayout();
    expect(layout.preset).toBe('scalper');
    expect(layout.panels).toEqual(TERMINAL_PRESETS.scalper.panels);
  });

  it('layoutStorageMigration: absent key → fallback to Scalper preset', async () => {
    const layoutMod = await importLayout();
    const layout = layoutMod.loadTerminalLayout();
    expect(layout.preset).toBe('scalper');
    expect(layout.panels.length).toBeGreaterThan(0);
  });

  it('layoutStorageMigration: invalid layout (duplicate panels) → fallback', async () => {
    localStorage.setItem(
      LAYOUT_KEY,
      JSON.stringify({
        v: 1,
        data: {
          preset: 'researcher',
          panels: [
            { id: 'movers', size: 'md' },
            { id: 'movers', size: 'md' }, // duplicate — invalid
          ],
        },
      }),
    );

    const layoutMod = await importLayout();
    const layout = layoutMod.loadTerminalLayout();
    expect(layout.preset).toBe('scalper');
  });

  it('layoutStorageMigration: valid layout round-trips through localStorage', async () => {
    const layoutMod = await importLayout();
    const valid = {
      preset: 'watchlist' as const,
      panels: [
        { id: 'watchlist' as const, size: 'lg' as const },
        { id: 'market-pulse' as const, size: 'md' as const },
      ],
    };

    expect(layoutMod.saveTerminalLayout(valid)).toBe(true);
    const loaded = layoutMod.loadTerminalLayout();
    expect(loaded).toEqual(valid);
  });

  it('layoutStorageMigration: unknown panel id → fallback', async () => {
    localStorage.setItem(
      LAYOUT_KEY,
      JSON.stringify({
        v: 1,
        data: {
          preset: 'scalper',
          panels: [{ id: 'not-a-panel', size: 'md' }],
        },
      }),
    );

    const layoutMod = await importLayout();
    expect(layoutMod.loadTerminalLayout().preset).toBe('scalper');
  });
});

// ── Threshold alerts ─────────────────────────────────────────────────────────

describe('thresholdAlertEvaluator', () => {
  const snapshot = {
    address: 'So11111111111111111111111111111111111111112',
    price: 3.5,
    liquidity: 42_000,
    volume24h: 900,
  };

  it('price above threshold → alert object returned', () => {
    const rule = {
      address: snapshot.address,
      metric: 'price' as const,
      direction: 'above' as const,
      threshold: 2,
    };
    const alert = evaluateThresholdAlert(rule, snapshot, 1234);

    expect(alert).not.toBeNull();
    expect(alert?.observedValue).toBe(3.5);
    expect(alert?.triggeredAt).toBe(1234);
    expect(alert?.rule).toEqual(rule);
  });

  it('price below threshold → no alert', () => {
    const alert = evaluateThresholdAlert(
      { address: snapshot.address, metric: 'price', direction: 'above', threshold: 10 },
      snapshot,
    );
    expect(alert).toBeNull();
  });

  it('direction below works for liquidity drops', () => {
    const alert = evaluateThresholdAlert(
      { address: snapshot.address, metric: 'liquidity', direction: 'below', threshold: 50_000 },
      snapshot,
    );
    expect(alert).not.toBeNull();
    expect(alert?.observedValue).toBe(42_000);
  });

  it('mismatched address → no alert', () => {
    const alert = evaluateThresholdAlert(
      { address: 'DifferentToken11111111111111111111111111111', metric: 'price', direction: 'above', threshold: 1 },
      snapshot,
    );
    expect(alert).toBeNull();
  });
});

// ── Holder concentration math ────────────────────────────────────────────────

describe('holderConcentrationMath', () => {
  it('BigInt basis points — no float drift', () => {
    // Supply 1,000,000; top account 10,000 (exactly 1% = 100 bps)
    const result = computeConcentration(
      [{ address: 'A', amount: '10000' }],
      '1000000',
    );
    expect(result.accounts[0].shareBps).toBe(100n);
    expect(result.top10ShareBps).toBe(100n);
    expect(result.top10SharePercent).toBe(1);
  });

  it('fractional bps truncate deterministically (integer division)', () => {
    // GH-A07 example: 1 of 1000 supply → (1 * 10000) / 1000 = 10 bps = 0.10%
    const tiny = computeConcentration([{ address: 'B', amount: '1' }], '1000');
    expect(tiny.accounts[0].shareBps).toBe(10n);
    expect(tiny.top10SharePercent).toBe(0.1);
  });

  it('top-10 aggregation with mixed amounts', () => {
    const accounts = [
      { address: 'A', amount: '100' },   // 1%
      { address: 'B', amount: '200' },   // 2%
      { address: 'C', amount: '50' },    // 0.5%
      { address: 'D', amount: '250' },   // 2.5%
    ];
    // sum 600 of 10000 = 6% = 600 bps
    const result = computeConcentration(accounts, '10000');
    expect(result.top10ShareBps).toBe(600n);
    expect(result.top10SharePercent).toBe(6);
    expect(result.accounts).toHaveLength(4);
    expect(result.partial).toBe(true);
  });

  it('zero supply → zeros, no division by zero', () => {
    const result = computeConcentration([{ address: 'A', amount: '10' }], '0');
    expect(result.top10ShareBps).toBe(0n);
    expect(result.accounts).toHaveLength(0);
  });

  it('bpsToPercentString formats exactly', () => {
    expect(bpsToPercentString(1234n)).toBe('12.34%');
    expect(bpsToPercentString(5n)).toBe('0.05%');
    expect(bpsToPercentString(10000n)).toBe('100.00%');
  });

  it('large BigInt amounts do not lose precision', () => {
    // 999_999_999 of 1_000_000_000 → 9999 bps (99.99%)
    const result = computeConcentration(
      [{ address: 'X', amount: '999999999' }],
      '1000000000',
    );
    expect(result.accounts[0].shareBps).toBe(9999n);
    expect(result.top10SharePercent).toBe(99.99);
  });
});
