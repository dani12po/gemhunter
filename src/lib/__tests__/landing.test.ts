/**
 * Landing content and component tests (Prompt 05).
 */

import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';

// ── Forbidden word scan ───────────────────────────────────────────────────────

function readAllContentFiles(dir: string): string[] {
  const results: string[] = [];
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...readAllContentFiles(full));
    } else if (entry.name.endsWith('.ts') || entry.name.endsWith('.tsx')) {
      results.push(full);
    }
  }
  return results;
}

const _FORBIDDEN_PATTERNS = [
  /\b100x\b/i,
  /\bmoon\b/i,
  /\bguaranteed\b/i,
  /\brisk-free\b/i,
  /\bexcl:audited\b/i, // "audited" forbidden as a trust claim
  /trusted by/i,
];

describe('Landing content — forbidden words', () => {
  const contentDir = path.resolve(process.cwd(), 'src/content');
  const files = readAllContentFiles(contentDir);

  it('src/content directory exists', () => {
    expect(fs.existsSync(contentDir)).toBe(true);
  });

  it('content files do not contain "100x"', () => {
    for (const file of files) {
      const text = fs.readFileSync(file, 'utf-8');
      expect(
        /\b100x\b/i.test(text),
        `File ${file} contains forbidden word "100x"`
      ).toBe(false);
    }
  });

  it('content files do not contain "moon" as a claim', () => {
    for (const file of files) {
      const text = fs.readFileSync(file, 'utf-8');
      // "moon" forbidden as a promise/claim (e.g. "to the moon")
      expect(
        /\bto the moon\b/i.test(text),
        `File ${file} contains forbidden phrase "to the moon"`
      ).toBe(false);
    }
  });

  it('content files do not contain "guaranteed"', () => {
    for (const file of files) {
      const text = fs.readFileSync(file, 'utf-8');
      expect(
        /\bguaranteed\b/i.test(text),
        `File ${file} contains forbidden word "guaranteed"`
      ).toBe(false);
    }
  });

  it('content files do not contain "risk-free"', () => {
    for (const file of files) {
      const text = fs.readFileSync(file, 'utf-8');
      expect(
        /\brisk-free\b/i.test(text),
        `File ${file} contains forbidden word "risk-free"`
      ).toBe(false);
    }
  });

  it('content files do not contain "trusted by"', () => {
    for (const file of files) {
      const text = fs.readFileSync(file, 'utf-8');
      expect(
        /trusted by/i.test(text),
        `File ${file} contains forbidden phrase "trusted by"`
      ).toBe(false);
    }
  });
});

// ── FEATURE_STATUS consistency ────────────────────────────────────────────────

describe('FEATURE_STATUS', () => {
  it('subscription status is coming_soon', async () => {
    const { FEATURE_STATUS } = await import('@/content/landing');
    expect(FEATURE_STATUS.subscription).toBe('coming_soon');
  });

  it('evmChains status is planned', async () => {
    const { FEATURE_STATUS } = await import('@/content/landing');
    expect(FEATURE_STATUS.evmChains).toBe('planned');
  });

  it('tokenScanner status is implemented', async () => {
    const { FEATURE_STATUS } = await import('@/content/landing');
    expect(FEATURE_STATUS.tokenScanner).toBe('implemented');
  });

  it('aiResearch status is experimental', async () => {
    const { FEATURE_STATUS } = await import('@/content/landing');
    expect(FEATURE_STATUS.aiResearch).toBe('experimental');
  });
});

// ── PLAN_QUOTAS consistency ────────────────────────────────────────────────────

describe('PLAN_QUOTAS', () => {
  it('free plan has 3 AI requests/day', async () => {
    const { PLAN_QUOTAS } = await import('@/content/landing');
    expect(PLAN_QUOTAS.free.aiPerDay).toBe(3);
  });

  it('premium plan has 5000 MCP calls/day', async () => {
    const { PLAN_QUOTAS } = await import('@/content/landing');
    expect(PLAN_QUOTAS.premium.mcpPerDay).toBe(5000);
  });
});

// ── LiveSnapshot stub ─────────────────────────────────────────────────────────

describe('getMarketSummary stub', () => {
  it('returns null (stub not implemented)', async () => {
    const { getMarketSummary } = await import('@/lib/market/summary');
    const result = await getMarketSummary();
    expect(result).toBeNull();
  });
});

// ── Sample tokens ─────────────────────────────────────────────────────────────

describe('SAMPLE_TOKENS', () => {
  it('has 5 tokens', async () => {
    const { SAMPLE_TOKENS } = await import('@/content/sample-tokens');
    expect(SAMPLE_TOKENS).toHaveLength(5);
  });

  it('all tokens have SMPL- prefix (clearly fictional)', async () => {
    const { SAMPLE_TOKENS } = await import('@/content/sample-tokens');
    for (const token of SAMPLE_TOKENS) {
      expect(token.symbol.startsWith('SMPL-')).toBe(true);
    }
  });

  it('all scores are in range 0-100', async () => {
    const { SAMPLE_TOKENS } = await import('@/content/sample-tokens');
    for (const token of SAMPLE_TOKENS) {
      expect(token.score).toBeGreaterThanOrEqual(0);
      expect(token.score).toBeLessThanOrEqual(100);
    }
  });
});

// ── Marketing components — no @solana/* imports ───────────────────────────────

describe('Marketing components — no @solana/* imports', () => {
  const marketingDir = path.resolve(process.cwd(), 'src/components/marketing');

  it('marketing directory exists', () => {
    expect(fs.existsSync(marketingDir)).toBe(true);
  });

  it('no marketing component imports @solana/*', () => {
    const files = readAllContentFiles(marketingDir);
    expect(files.length).toBeGreaterThan(0);

    for (const file of files) {
      const text = fs.readFileSync(file, 'utf-8');
      expect(
        /@solana\//.test(text),
        `File ${file} imports from @solana/*`
      ).toBe(false);
    }
  });

  it('no marketing route imports wallet-adapter', () => {
    const marketingRouteDir = path.resolve(process.cwd(), 'src/app/(marketing)');
    const routeFiles = readAllContentFiles(marketingRouteDir);

    for (const file of routeFiles) {
      const text = fs.readFileSync(file, 'utf-8');
      expect(
        /wallet-adapter/.test(text),
        `File ${file} imports wallet-adapter`
      ).toBe(false);
    }
  });
});

// ── HERO content ──────────────────────────────────────────────────────────────

describe('HERO content', () => {
  it('h1 is the P03 crypto intelligence headline', async () => {
    const { HERO } = await import('@/content/landing');
    expect(HERO.h1).toBe(
      'Crypto intelligence terminal. Spot early. Analyze deeply. Act wisely.',
    );
  });

  it('eyebrow contains Solana', async () => {
    const { HERO } = await import('@/content/landing');
    expect(HERO.eyebrow).toContain('Solana');
  });

  it('eyebrow says Multi-chain Planned (not Beta)', async () => {
    const { HERO } = await import('@/content/landing');
    expect(HERO.eyebrow).toContain('Multi-chain Planned');
  });

  it('sub mentions real-time token scanner', async () => {
    const { HERO } = await import('@/content/landing');
    expect(HERO.sub.toLowerCase()).toContain('real-time token scanner');
  });
});

// ── FAQ content ───────────────────────────────────────────────────────────────

describe('FAQ_ITEMS', () => {
  it('has at least 7 questions', async () => {
    const { FAQ_ITEMS } = await import('@/content/landing');
    expect(FAQ_ITEMS.length).toBeGreaterThanOrEqual(7);
  });

  it('swap fee question mentions 0.5%', async () => {
    const { FAQ_ITEMS } = await import('@/content/landing');
    const feeItem = FAQ_ITEMS.find((f) => f.id === 'swap-fee');
    expect(feeItem).toBeDefined();
    expect(feeItem?.answer).toContain('0.5%');
  });

  it('wallet-needed question says no', async () => {
    const { FAQ_ITEMS } = await import('@/content/landing');
    const item = FAQ_ITEMS.find((f) => f.id === 'wallet-needed');
    expect(item).toBeDefined();
    expect(item?.answer.toLowerCase()).toContain('no');
  });
});

// ── P03: TRIAL_CTA ────────────────────────────────────────────────────────────

describe('TRIAL_CTA (P03)', () => {
  it('exists and has headline, body, cta keys', async () => {
    const { TRIAL_CTA } = await import('@/content/landing');
    expect(TRIAL_CTA).toBeDefined();
    expect(typeof TRIAL_CTA.headline).toBe('string');
    expect(typeof TRIAL_CTA.body).toBe('string');
    expect(typeof TRIAL_CTA.cta).toBe('string');
  });

  it('headline is not empty', async () => {
    const { TRIAL_CTA } = await import('@/content/landing');
    expect(TRIAL_CTA.headline.length).toBeGreaterThan(0);
  });

  it('body is not empty', async () => {
    const { TRIAL_CTA } = await import('@/content/landing');
    expect(TRIAL_CTA.body.length).toBeGreaterThan(0);
  });

  it('cta is not empty', async () => {
    const { TRIAL_CTA } = await import('@/content/landing');
    expect(TRIAL_CTA.cta.length).toBeGreaterThan(0);
  });

  it('body mentions 2 free uses and no signup', async () => {
    const { TRIAL_CTA } = await import('@/content/landing');
    expect(TRIAL_CTA.body.toLowerCase()).toContain('2 free');
    expect(TRIAL_CTA.body.toLowerCase()).toContain('no signup');
  });
});

// ── P03: Forbidden words in new content ───────────────────────────────────────

describe('P03 content — no forbidden marketing words', () => {
  it('TRIAL_CTA has no "100x"', async () => {
    const { TRIAL_CTA } = await import('@/content/landing');
    const text = JSON.stringify(TRIAL_CTA);
    expect(/\b100x\b/i.test(text)).toBe(false);
  });

  it('TRIAL_CTA has no "guaranteed"', async () => {
    const { TRIAL_CTA } = await import('@/content/landing');
    const text = JSON.stringify(TRIAL_CTA);
    expect(/\bguaranteed\b/i.test(text)).toBe(false);
  });

  it('TRIAL_CTA has no "risk-free"', async () => {
    const { TRIAL_CTA } = await import('@/content/landing');
    const text = JSON.stringify(TRIAL_CTA);
    expect(/\brisk-free\b/i.test(text)).toBe(false);
  });

  it('HERO has no "100x"', async () => {
    const { HERO } = await import('@/content/landing');
    const text = JSON.stringify(HERO);
    expect(/\b100x\b/i.test(text)).toBe(false);
  });
});

// ── P03: Sample/DEMO labels ───────────────────────────────────────────────────

describe('P03 sample data labels', () => {
  it('SAMPLE_TOKENS symbols all use SMPL- prefix (fictional)', async () => {
    const { SAMPLE_TOKENS } = await import('@/content/sample-tokens');
    for (const token of SAMPLE_TOKENS) {
      expect(token.symbol.startsWith('SMPL-')).toBe(true);
    }
  });

  it('ProductPreview component file contains "Sample data" label text', () => {
    const filePath = path.resolve(
      process.cwd(),
      'src/components/marketing/ProductPreview.tsx',
    );
    const text = fs.readFileSync(filePath, 'utf-8');
    expect(text).toContain('Sample data');
  });

  it('TerminalShowcase component file contains "DEMO" label', () => {
    const filePath = path.resolve(
      process.cwd(),
      'src/components/marketing/TerminalShowcase.tsx',
    );
    const text = fs.readFileSync(filePath, 'utf-8');
    expect(text).toContain('DEMO');
  });
});

// ── P03: HeroBackground static fallback ──────────────────────────────────────

describe('P03 HeroBackground', () => {
  it('HeroBackground file exists', () => {
    const filePath = path.resolve(
      process.cwd(),
      'src/components/marketing/HeroBackground.tsx',
    );
    expect(fs.existsSync(filePath)).toBe(true);
  });

  it('Hero.tsx uses next/dynamic with ssr:false for HeroBackground', () => {
    const filePath = path.resolve(process.cwd(), 'src/components/marketing/Hero.tsx');
    const text = fs.readFileSync(filePath, 'utf-8');
    expect(text).toContain('ssr: false');
  });

  it('HeroBackground uses requestAnimationFrame (not setInterval)', () => {
    const filePath = path.resolve(
      process.cwd(),
      'src/components/marketing/HeroBackground.tsx',
    );
    const text = fs.readFileSync(filePath, 'utf-8');
    expect(text).toContain('requestAnimationFrame');
    expect(text).not.toContain('setInterval');
  });

  it('HeroBackground pauses on visibility change', () => {
    const filePath = path.resolve(
      process.cwd(),
      'src/components/marketing/HeroBackground.tsx',
    );
    const text = fs.readFileSync(filePath, 'utf-8');
    expect(text).toContain('visibilitychange');
  });

  it('HeroBackground caps DPR at 2', () => {
    const filePath = path.resolve(
      process.cwd(),
      'src/components/marketing/HeroBackground.tsx',
    );
    const text = fs.readFileSync(filePath, 'utf-8');
    expect(text).toContain('Math.min');
    expect(text).toContain(', 2)');
  });
});
