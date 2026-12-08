import { describe, it, expect } from 'vitest';
import {
  formatUsd,
  formatCompact,
  formatPercent,
  formatPrice,
  shortAddress,
  timeAgo,
} from '../format';

/* ── formatUsd ───────────────────────────────────────────────── */
describe('formatUsd', () => {
  it('formats zero', () => {
    expect(formatUsd(0)).toBe('$0.00');
  });

  it('formats small positive < 0.01', () => {
    const r = formatUsd(0.00123);
    expect(r).toMatch(/^\$/);
    expect(r.length).toBeGreaterThan(2);
  });

  it('formats small positive 0.01–1', () => {
    expect(formatUsd(0.5234)).toBe('$0.5234');
  });

  it('formats amount >= 1', () => {
    expect(formatUsd(12.34)).toBe('$12.34');
  });

  it('formats amount >= 1000 without decimals', () => {
    expect(formatUsd(1234)).toBe('$1,234');
  });

  it('formats large amount', () => {
    expect(formatUsd(1_234_567)).toBe('$1,234,567');
  });

  it('formats negative', () => {
    expect(formatUsd(-5.5)).toBe('$-5.50');
  });

  it('handles NaN', () => {
    expect(formatUsd(NaN)).toBe('$0.00');
  });

  it('handles Infinity', () => {
    expect(formatUsd(Infinity)).toBe('$0.00');
  });

  it('compact mode for large values', () => {
    const r = formatUsd(2_500_000, { compact: true });
    expect(r).toContain('M');
  });
});

/* ── formatCompact ───────────────────────────────────────────── */
describe('formatCompact', () => {
  it('formats zero', () => {
    expect(formatCompact(0)).toBe('0');
  });

  it('formats < 1000', () => {
    expect(formatCompact(999)).toBe('999');
  });

  it('formats thousands', () => {
    expect(formatCompact(1234)).toBe('1.2K');
  });

  it('formats millions', () => {
    expect(formatCompact(1_200_000)).toBe('1.2M');
  });

  it('formats billions', () => {
    expect(formatCompact(1_200_000_000)).toBe('1.2B');
  });

  it('formats trillions', () => {
    expect(formatCompact(1_200_000_000_000)).toBe('1.2T');
  });

  it('formats negative', () => {
    expect(formatCompact(-5000)).toBe('-5.0K');
  });

  it('handles NaN', () => {
    expect(formatCompact(NaN)).toBe('0');
  });

  it('handles Infinity', () => {
    expect(formatCompact(Infinity)).toBe('0');
  });
});

/* ── formatPercent ───────────────────────────────────────────── */
describe('formatPercent', () => {
  it('formats zero as neutral', () => {
    expect(formatPercent(0)).toBe('0.00%');
  });

  it('formats positive with + sign', () => {
    expect(formatPercent(12.5)).toBe('+12.50%');
  });

  it('formats negative with - sign', () => {
    expect(formatPercent(-3.14)).toBe('-3.14%');
  });

  it('formats very large positive', () => {
    expect(formatPercent(10000)).toBe('+10000.00%');
  });

  it('handles NaN', () => {
    expect(formatPercent(NaN)).toBe('—');
  });

  it('handles Infinity', () => {
    expect(formatPercent(Infinity)).toBe('—');
  });

  it('respects custom decimals', () => {
    expect(formatPercent(1.234, 1)).toBe('+1.2%');
  });
});

/* ── formatPrice ─────────────────────────────────────────────── */
describe('formatPrice', () => {
  it('formats zero', () => {
    expect(formatPrice(0)).toBe('0');
  });

  it('formats integer', () => {
    expect(formatPrice(123)).toMatch(/^123/);
  });

  it('formats large decimal >= 1', () => {
    expect(formatPrice(1.2345)).toBe('1.2345');
  });

  it('formats small decimal 0.001–1', () => {
    expect(formatPrice(0.001234)).toBe('0.001234');
  });

  it('formats very small with subscript notation', () => {
    const r = formatPrice(0.00001234);
    // should contain subscript-style zeros indicator
    expect(r).toMatch(/^0\.0\d+/);
  });

  it('formats extremely small', () => {
    const r = formatPrice(0.000000001);
    expect(r).toMatch(/^0\.0\d+/);
  });

  it('handles NaN', () => {
    expect(formatPrice(NaN)).toBe('—');
  });

  it('handles Infinity', () => {
    expect(formatPrice(Infinity)).toBe('—');
  });

  it('handles negative very small', () => {
    const r = formatPrice(-0.00001234);
    expect(r).toMatch(/^-/);
  });
});

/* ── shortAddress ────────────────────────────────────────────── */
describe('shortAddress', () => {
  const addr = 'So11111111111111111111111111111111111111112';

  it('truncates long address', () => {
    expect(shortAddress(addr)).toBe('So11…1112');
  });

  it('custom lead/tail', () => {
    expect(shortAddress(addr, 6, 6)).toBe('So1111…111112');
  });

  it('returns address if short enough', () => {
    expect(shortAddress('abcdefgh', 4, 4)).toBe('abcdefgh');
  });

  it('handles empty string', () => {
    expect(shortAddress('')).toBe('');
  });

  it('handles null-like value', () => {
    // @ts-expect-error testing runtime safety
    expect(shortAddress(null)).toBe('');
  });
});

/* ── timeAgo ─────────────────────────────────────────────────── */
describe('timeAgo', () => {
  const now = Date.now();

  it('shows seconds for recent', () => {
    expect(timeAgo(now - 12000)).toBe('12s ago');
  });

  it('shows minutes', () => {
    expect(timeAgo(now - 5 * 60 * 1000)).toBe('5m ago');
  });

  it('shows hours', () => {
    expect(timeAgo(now - 3 * 60 * 60 * 1000)).toBe('3h ago');
  });

  it('shows days', () => {
    expect(timeAgo(now - 2 * 24 * 60 * 60 * 1000)).toBe('2d ago');
  });

  it('shows months', () => {
    expect(timeAgo(now - 60 * 24 * 60 * 60 * 1000)).toBe('2mo ago');
  });

  it('shows years', () => {
    expect(timeAgo(now - 400 * 24 * 60 * 60 * 1000)).toBe('1y ago');
  });

  it('handles Date object', () => {
    expect(timeAgo(new Date(now - 30000))).toBe('30s ago');
  });

  it('handles ISO string', () => {
    const iso = new Date(now - 60000).toISOString();
    expect(timeAgo(iso)).toBe('1m ago');
  });

  it('handles future date as just now', () => {
    expect(timeAgo(now + 10000)).toBe('just now');
  });

  it('handles invalid date', () => {
    expect(timeAgo('not-a-date')).toBe('—');
  });
});
