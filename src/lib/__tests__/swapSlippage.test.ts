/**
 * Tests for src/lib/swap/slippage.ts (SwapSettings validation logic).
 */

import { describe, it, expect } from 'vitest';
import {
  validateSlippage,
  bpsToPctLabel,
  SLIPPAGE_PRESETS,
  SLIPPAGE_MIN_PCT,
  SLIPPAGE_MAX_PCT,
} from '@/lib/swap/slippage';

describe('validateSlippage', () => {
  it('accepts each preset', () => {
    for (const pct of SLIPPAGE_PRESETS) {
      const v = validateSlippage(pct);
      expect(v.valid).toBe(true);
      expect(v.bps).toBe(Math.round(pct * 100));
      expect(v.warning).toBe(pct > 3);
    }
  });

  it('accepts the lower boundary (0.05%)', () => {
    const v = validateSlippage('0.05');
    expect(v.valid).toBe(true);
    expect(v.bps).toBe(5);
    expect(v.warning).toBe(false);
  });

  it('accepts the upper boundary (50%)', () => {
    const v = validateSlippage('50');
    expect(v.valid).toBe(true);
    expect(v.bps).toBe(5000);
    expect(v.warning).toBe(true);
  });

  it('rejects below the minimum (0.04%)', () => {
    expect(validateSlippage('0.04').valid).toBe(false);
  });

  it('rejects above the maximum (50.01%)', () => {
    expect(validateSlippage('50.01').valid).toBe(false);
  });

  it('rejects zero, negative, empty, and non-numeric input', () => {
    expect(validateSlippage('0').valid).toBe(false);
    expect(validateSlippage('-1').valid).toBe(false);
    expect(validateSlippage('').valid).toBe(false);
    expect(validateSlippage('abc').valid).toBe(false);
    expect(validateSlippage(0).valid).toBe(false);
    expect(validateSlippage(-5).valid).toBe(false);
  });

  it('rejects scientific notation as invalid input', () => {
    expect(validateSlippage('1e-2').valid).toBe(false);
  });

  it('strips a trailing % sign', () => {
    const v = validateSlippage('0.5%');
    expect(v.valid).toBe(true);
    expect(v.bps).toBe(50);
  });

  it('flags warning only above 3%', () => {
    expect(validateSlippage('3').warning).toBe(false);
    expect(validateSlippage('3.01').warning).toBe(true);
    expect(validateSlippage('5').warning).toBe(true);
  });

  it('bps are integers (rounded)', () => {
    expect(validateSlippage('0.123').bps).toBe(12);
    expect(validateSlippage('0.156').bps).toBe(16);
  });
});

describe('bpsToPctLabel', () => {
  it('formats whole percentages without decimals', () => {
    expect(bpsToPctLabel(100)).toBe('1%');
    expect(bpsToPctLabel(5000)).toBe('50%');
  });
  it('formats fractional percentages', () => {
    expect(bpsToPctLabel(50)).toBe('0.5%');
    expect(bpsToPctLabel(5)).toBe('0.05%');
  });
});

describe('SLIPPAGE constants', () => {
  it('min < warn < max is consistent', () => {
    expect(SLIPPAGE_MIN_PCT).toBe(0.05);
    expect(SLIPPAGE_MAX_PCT).toBe(50);
    expect(SLIPPAGE_MIN_PCT < 3 && 3 < SLIPPAGE_MAX_PCT).toBe(true);
  });
});
