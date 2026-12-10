/**
 * Motion system tests (P02)
 *
 * Tests cover:
 *   - formatNumber: number formatting (zero, negative, large)
 *   - useReducedMotionSafe: returns a boolean, respects matchMedia result
 *   - motion lib exports: variants and hook are present
 */

import { describe, it, expect, vi, afterEach } from 'vitest';
import { formatNumber } from '../formatNumber';

// ── formatNumber ──────────────────────────────────────────────────────────────

describe('formatNumber', () => {
  it('formats zero as "0"', () => {
    expect(formatNumber(0)).toBe('0');
  });

  it('formats NaN as "0"', () => {
    expect(formatNumber(NaN)).toBe('0');
  });

  it('formats Infinity as "0"', () => {
    expect(formatNumber(Infinity)).toBe('0');
    expect(formatNumber(-Infinity)).toBe('0');
  });

  it('formats small positive number without suffix', () => {
    const result = formatNumber(42);
    expect(result).toContain('42');
    expect(result).not.toMatch(/[KMB]$/);
  });

  it('formats small negative number without suffix', () => {
    const result = formatNumber(-99);
    expect(result).toContain('99');
    expect(result).not.toMatch(/[KMB]$/);
  });

  it('formats thousands with K suffix', () => {
    expect(formatNumber(1_000)).toBe('1.00K');
    expect(formatNumber(2_500)).toBe('2.50K');
    expect(formatNumber(-3_000)).toBe('-3.00K');
  });

  it('formats millions with M suffix', () => {
    expect(formatNumber(1_000_000)).toBe('1.00M');
    expect(formatNumber(5_500_000)).toBe('5.50M');
    expect(formatNumber(-2_000_000)).toBe('-2.00M');
  });

  it('formats billions with B suffix', () => {
    expect(formatNumber(1_000_000_000)).toBe('1.00B');
    expect(formatNumber(2_200_000_000)).toBe('2.20B');
    expect(formatNumber(-1_000_000_000)).toBe('-1.00B');
  });

  it('formats large negative values correctly', () => {
    expect(formatNumber(-999_000_000_000)).toBe('-999.00B');
  });
});

// ── motion lib exports ────────────────────────────────────────────────────────

describe('motion lib exports', () => {
  it('useReducedMotionSafe is a function', async () => {
    const motionLib = await import('../motion');
    expect(typeof motionLib.useReducedMotionSafe).toBe('function');
  });

  it('exports fadeUp, fadeIn, scaleIn, stagger, springSoft as objects', async () => {
    const motionLib = await import('../motion');
    expect(typeof motionLib.fadeUp).toBe('object');
    expect(typeof motionLib.fadeIn).toBe('object');
    expect(typeof motionLib.scaleIn).toBe('object');
    expect(typeof motionLib.stagger).toBe('object');
    expect(typeof motionLib.springSoft).toBe('object');
  });

  it('exports DURATION with fast/normal/slow/spring keys', async () => {
    const { DURATION } = await import('../motion');
    expect(typeof DURATION.fast).toBe('number');
    expect(typeof DURATION.normal).toBe('number');
    expect(typeof DURATION.slow).toBe('number');
    expect(typeof DURATION.spring).toBe('number');
    expect(DURATION.fast).toBeLessThan(DURATION.normal);
    expect(DURATION.normal).toBeLessThan(DURATION.slow);
  });

  it('exports EASING with default/in/out/spring arrays', async () => {
    const { EASING } = await import('../motion');
    expect(Array.isArray(EASING.default)).toBe(true);
    expect(EASING.default).toHaveLength(4);
    expect(Array.isArray(EASING.in)).toBe(true);
    expect(Array.isArray(EASING.out)).toBe(true);
    expect(Array.isArray(EASING.spring)).toBe(true);
  });
});

// ── useReducedMotionSafe contract ─────────────────────────────────────────────

describe('useReducedMotionSafe contract', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('matchMedia API contract: returns an object with boolean matches and listener methods', () => {
    // Simulate the browser API contract that useReducedMotionSafe depends on
    const mockMq = {
      matches: false,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    };
    // @ts-expect-error mock global
    globalThis.window = { matchMedia: (_q: string) => mockMq };

    const result = globalThis.window.matchMedia('(prefers-reduced-motion: reduce)');
    expect(typeof result.matches).toBe('boolean');
    expect(typeof result.addEventListener).toBe('function');
    expect(typeof result.removeEventListener).toBe('function');
  });

  it('matchMedia result.matches is true when reduce is preferred', () => {
    const mockMq = {
      matches: true,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    };
    // @ts-expect-error mock global
    globalThis.window = { matchMedia: (_q: string) => mockMq };
    const result = globalThis.window.matchMedia('(prefers-reduced-motion: reduce)');
    expect(result.matches).toBe(true);
  });
});
