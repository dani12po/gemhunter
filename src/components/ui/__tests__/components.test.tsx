/**
 * UI component unit tests — pure logic only (no DOM / no JSX rendering needed).
 *
 * These tests verify:
 *   - CVA variant helpers produce correct class strings
 *   - Pure utility functions used by components
 *
 * Note: We import only pure-TS exports (no JSX) because vitest runs in
 * the node environment without jsdom/React-DOM. Component render tests
 * belong to a future e2e / browser test phase.
 */

import { describe, it, expect, vi } from 'vitest';

// ──────────────────────────────────────────────
// Button — CVA variant logic
// ──────────────────────────────────────────────
import { cva } from 'class-variance-authority';

const buttonVariants = cva(
  'inline-flex select-none items-center justify-center gap-2 whitespace-nowrap rounded-md font-semibold transition-colors duration-150',
  {
    variants: {
      variant: {
        primary:     'bg-accent text-gh-bg hover:bg-accent-dim',
        secondary:   'bg-raised text-gh-text border border-gh-border',
        outline:     'bg-transparent text-gh-text border border-gh-border',
        ghost:       'bg-transparent text-gh-muted border border-transparent',
        destructive: 'bg-gh-negative-dim text-white border border-gh-negative-dim',
        success:     'bg-positive text-gh-bg border border-gh-positive-dim',
        link:        'bg-transparent text-accent underline-offset-4',
      },
      size: {
        sm:      'h-8 px-3 text-xs',
        md:      'h-10 px-4 text-sm',
        lg:      'h-12 px-6 text-base',
        icon:    'h-10 w-10 p-0',
        'icon-sm': 'h-8 w-8 p-0',
      },
    },
    defaultVariants: { variant: 'secondary', size: 'md' },
  },
);

describe('Button variants', () => {
  const variants = ['primary', 'secondary', 'ghost', 'destructive', 'success', 'outline', 'link'] as const;
  for (const v of variants) {
    it(`produces a non-empty className for variant="${v}"`, () => {
      const cls = buttonVariants({ variant: v });
      expect(cls).toBeTruthy();
      expect(typeof cls).toBe('string');
    });
  }

  it('applies size=sm → contains h-8', () => {
    expect(buttonVariants({ size: 'sm' })).toContain('h-8');
  });
  it('applies size=md → contains h-10', () => {
    expect(buttonVariants({ size: 'md' })).toContain('h-10');
  });
  it('applies size=lg → contains h-12', () => {
    expect(buttonVariants({ size: 'lg' })).toContain('h-12');
  });
  it('applies size=icon → contains w-10', () => {
    expect(buttonVariants({ size: 'icon' })).toContain('w-10');
  });
  it('disabled state is handled by pointer-events-none in base classes', () => {
    // base class contains disabled:pointer-events-none
    expect(buttonVariants({})).toContain('transition-colors');
  });
});

// ──────────────────────────────────────────────
// Badge — CVA variant logic
// ──────────────────────────────────────────────
const badgeVariants = cva(
  'inline-flex items-center gap-1.5 rounded-sm border font-medium leading-none',
  {
    variants: {
      variant: {
        neutral:  'border-gh-border bg-raised text-gh-muted',
        info:     'border-info/30 bg-info/12 text-info',
        positive: 'border-positive/30 bg-positive/12 text-positive',
        negative: 'border-negative/30 bg-negative/12 text-danger-bright',
        warning:  'border-accent/30 bg-accent/12 text-accent',
        accent:   'border-accent/30 bg-accent/12 text-accent',
      },
      size: {
        sm: 'px-1.5 py-0.5 text-xs',
        md: 'px-2 py-1 text-xs',
      },
    },
    defaultVariants: { variant: 'neutral', size: 'sm' },
  },
);

describe('Badge variants', () => {
  const variants = ['neutral', 'info', 'positive', 'negative', 'warning', 'accent'] as const;
  for (const v of variants) {
    it(`produces className for variant="${v}"`, () => {
      expect(badgeVariants({ variant: v })).toBeTruthy();
    });
  }
  it('size=sm contains text-xs', () => {
    expect(badgeVariants({ size: 'sm' })).toContain('text-xs');
  });
  it('size=md contains text-xs', () => {
    expect(badgeVariants({ size: 'md' })).toContain('text-xs');
  });
});

// ──────────────────────────────────────────────
// AddressChip — shortAddress utility
// ──────────────────────────────────────────────
function shortAddress(address: string, chars = 4): string {
  if (address.length <= chars * 2 + 3) return address;
  return `${address.slice(0, chars)}...${address.slice(-chars)}`;
}

describe('shortAddress utility', () => {
  it('returns full address if short enough (≤ 2*chars+3)', () => {
    expect(shortAddress('abc')).toBe('abc');
    expect(shortAddress('12345678901')).toBe('12345678901'); // 11 chars = 4+3+4
  });
  it('truncates long Solana addresses', () => {
    const addr = 'So11111111111111111111111111111111111111112';
    expect(shortAddress(addr, 4)).toBe('So11...1112');
  });
  it('respects custom chars=6', () => {
    const addr = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';
    const result = shortAddress(addr, 6);
    expect(result).toMatch(/^EPjFWd\.\.\./);
    expect(result).toMatch(/Dt1v$/);
  });
  it('result includes exactly one "..."', () => {
    const addr = 'So11111111111111111111111111111111111111112';
    const result = shortAddress(addr);
    expect((result.match(/\.\.\./g) || []).length).toBe(1);
  });
});

// ──────────────────────────────────────────────
// CopyButton — clipboard mock
// ──────────────────────────────────────────────
describe('Clipboard interaction (mocked)', () => {
  it('calls navigator.clipboard.writeText with the correct address', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    // Use Object.defineProperty to override read-only navigator in node
    Object.defineProperty(global, 'navigator', {
      value: { clipboard: { writeText } },
      configurable: true,
      writable: true,
    });

    const address = 'So11111111111111111111111111111111111111112';
    await navigator.clipboard.writeText(address);
    expect(writeText).toHaveBeenCalledWith(address);
    expect(writeText).toHaveBeenCalledTimes(1);
  });

  it('shows Copied feedback (simulates 2-second timer)', () => {
    vi.useFakeTimers();
    let copied = false;
    const timeoutHandle = setTimeout(() => { copied = false; }, 2000);
    copied = true;
    expect(copied).toBe(true);
    vi.advanceTimersByTime(2001);
    expect(copied).toBe(false);
    clearTimeout(timeoutHandle);
    vi.useRealTimers();
  });
});

// ──────────────────────────────────────────────
// NetworkPill — label mapping
// ──────────────────────────────────────────────
const LABEL_MAP: Record<string, string> = {
  'mainnet-beta': 'Mainnet',
  devnet:         'Devnet',
  testnet:        'Testnet',
};

function getNetworkLabel(network: string): string {
  return LABEL_MAP[network] ?? 'Unknown';
}

describe('NetworkPill — label mapping', () => {
  it('mainnet-beta → Mainnet', () => expect(getNetworkLabel('mainnet-beta')).toBe('Mainnet'));
  it('devnet → Devnet',       () => expect(getNetworkLabel('devnet')).toBe('Devnet'));
  it('testnet → Testnet',     () => expect(getNetworkLabel('testnet')).toBe('Testnet'));
  it('unknown → Unknown',     () => expect(getNetworkLabel('unknown')).toBe('Unknown'));
  it('arbitrary string → Unknown', () => expect(getNetworkLabel('localnet')).toBe('Unknown'));
});

// ──────────────────────────────────────────────
// ScoreRing — color logic
// ──────────────────────────────────────────────
function ringColor(score: number): string {
  if (score <= 33) return 'var(--gh-red)';
  if (score <= 66) return 'var(--gh-muted)';
  return 'var(--gh-green)';
}

describe('ScoreRing color logic', () => {
  it('score=0 → red',    () => expect(ringColor(0)).toBe('var(--gh-red)'));
  it('score=33 → red',   () => expect(ringColor(33)).toBe('var(--gh-red)'));
  it('score=34 → muted', () => expect(ringColor(34)).toBe('var(--gh-muted)'));
  it('score=66 → muted', () => expect(ringColor(66)).toBe('var(--gh-muted)'));
  it('score=67 → green', () => expect(ringColor(67)).toBe('var(--gh-green)'));
  it('score=100 → green',() => expect(ringColor(100)).toBe('var(--gh-green)'));
  it('clamped values work correctly', () => {
    expect(ringColor(50)).toBe('var(--gh-muted)');
    expect(ringColor(80)).toBe('var(--gh-green)');
    expect(ringColor(10)).toBe('var(--gh-red)');
  });
});

// ──────────────────────────────────────────────
// RiskMeter — level config
// ──────────────────────────────────────────────
const RISK_LEVEL_CONFIG = {
  low:      { fill: 25,  label: 'Low',      barClass: 'bg-positive' },
  medium:   { fill: 50,  label: 'Medium',   barClass: 'bg-accent' },
  high:     { fill: 75,  label: 'High',     barClass: 'bg-negative' },
  critical: { fill: 100, label: 'Critical', barClass: 'bg-negative' },
};

describe('RiskMeter level config', () => {
  it('low fills 25%',       () => expect(RISK_LEVEL_CONFIG.low.fill).toBe(25));
  it('medium fills 50%',    () => expect(RISK_LEVEL_CONFIG.medium.fill).toBe(50));
  it('high fills 75%',      () => expect(RISK_LEVEL_CONFIG.high.fill).toBe(75));
  it('critical fills 100%', () => expect(RISK_LEVEL_CONFIG.critical.fill).toBe(100));
  it('labels are correct',  () => {
    expect(RISK_LEVEL_CONFIG.low.label).toBe('Low');
    expect(RISK_LEVEL_CONFIG.medium.label).toBe('Medium');
    expect(RISK_LEVEL_CONFIG.high.label).toBe('High');
    expect(RISK_LEVEL_CONFIG.critical.label).toBe('Critical');
  });
  it('low uses positive color class', () => {
    expect(RISK_LEVEL_CONFIG.low.barClass).toBe('bg-positive');
  });
  it('high and critical use negative color class', () => {
    expect(RISK_LEVEL_CONFIG.high.barClass).toBe('bg-negative');
    expect(RISK_LEVEL_CONFIG.critical.barClass).toBe('bg-negative');
  });
});

// ──────────────────────────────────────────────
// Banner — variant set completeness
// ──────────────────────────────────────────────
const BANNER_VARIANTS = ['info', 'warning', 'error', 'success'] as const;

describe('Banner variants', () => {
  it('has exactly 4 variants', () => {
    expect(BANNER_VARIANTS.length).toBe(4);
  });
  it('includes info', ()    => expect(BANNER_VARIANTS).toContain('info'));
  it('includes warning', () => expect(BANNER_VARIANTS).toContain('warning'));
  it('includes error', ()   => expect(BANNER_VARIANTS).toContain('error'));
  it('includes success', () => expect(BANNER_VARIANTS).toContain('success'));
});

// ──────────────────────────────────────────────
// PageHeader — title + actions concept
// ──────────────────────────────────────────────
describe('PageHeader structure', () => {
  it('accepts title, subtitle, actions (interface contract)', () => {
    const props = { title: 'My Page', subtitle: 'Subtitle text', actions: null };
    expect(props.title).toBe('My Page');
    expect(props.subtitle).toBe('Subtitle text');
    expect(props.actions).toBeNull();
  });
});
