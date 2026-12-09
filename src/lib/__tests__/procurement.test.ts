/**
 * Tests for provider procurement ROI scoring and plan normalization.
 *
 * Phase 08 — src/lib/providers/roiScoring.ts
 */
import { describe, it, expect } from 'vitest';
import { scoreProviderROI } from '../providers/roiScoring';
import type { ProviderDemandSignals } from '../providers/roiScoring';
import type { ProviderProcurementConfig } from '../providers/procurement';
import { normalizePlanId, PLAN_ALIAS } from '../subscription/types';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeConfig(
  partial: Partial<ProviderProcurementConfig> = {},
): ProviderProcurementConfig {
  return {
    providerId: 'test-provider',
    planName: 'Test Plan',
    tier: 'free',
    monthlyCostUsd: 0,
    supportedChains: ['solana'],
    supportedDomains: ['market'],
    dataRights: ['internal-use'],
    qualityDelta: 'unknown',
    monthlyBudgetCapUsd: 0,
    approvalState: 'approved',
    ...partial,
  };
}

function makeSignals(
  partial: Partial<ProviderDemandSignals> = {},
): ProviderDemandSignals {
  return {
    dailyRequestCount: 100,
    failureRate: 0,
    missingDataRate: 0,
    staleCacheHitRate: 0,
    source: 'measured',
    ...partial,
  };
}

// ---------------------------------------------------------------------------
// scoreProviderROI — 'consider' path
// ---------------------------------------------------------------------------

describe('scoreProviderROI - consider', () => {
  it('returns consider when failureRate > 0.05 and qualityDelta is high', () => {
    const config = makeConfig({ qualityDelta: 'high' });
    const signals = makeSignals({ failureRate: 0.1, source: 'measured' });
    const score = scoreProviderROI(config, signals);
    expect(score.upgradeRecommendation).toBe('consider');
  });

  it('sets dataAvailability to measured when source is measured', () => {
    const config = makeConfig({ qualityDelta: 'high' });
    const signals = makeSignals({ failureRate: 0.1, source: 'measured' });
    const score = scoreProviderROI(config, signals);
    expect(score.dataAvailability).toBe('measured');
  });

  it('includes a failure-rate justification', () => {
    const config = makeConfig({ qualityDelta: 'high' });
    const signals = makeSignals({ failureRate: 0.1, source: 'measured' });
    const score = scoreProviderROI(config, signals);
    expect(score.upgradeJustification.some((j) => j.includes('10.0%'))).toBe(true);
  });

  it('does NOT return consider when failureRate > 0.05 but qualityDelta is low', () => {
    const config = makeConfig({ qualityDelta: 'low' });
    const signals = makeSignals({ failureRate: 0.1, source: 'measured' });
    const score = scoreProviderROI(config, signals);
    expect(score.upgradeRecommendation).not.toBe('consider');
  });

  it('does NOT return consider when qualityDelta is high but failureRate is 0.03', () => {
    const config = makeConfig({ qualityDelta: 'high' });
    const signals = makeSignals({ failureRate: 0.03, source: 'measured' });
    const score = scoreProviderROI(config, signals);
    expect(score.upgradeRecommendation).not.toBe('consider');
  });
});

// ---------------------------------------------------------------------------
// scoreProviderROI — 'hold' path
// ---------------------------------------------------------------------------

describe('scoreProviderROI - hold', () => {
  it('returns hold when failureRate < 0.02 and missingDataRate < 0.1', () => {
    const config = makeConfig({ qualityDelta: 'medium' });
    const signals = makeSignals({ failureRate: 0.01, missingDataRate: 0.05, source: 'measured' });
    const score = scoreProviderROI(config, signals);
    expect(score.upgradeRecommendation).toBe('hold');
  });

  it('sets dataAvailability to measured when source is measured', () => {
    const config = makeConfig();
    const signals = makeSignals({ failureRate: 0.01, missingDataRate: 0.05, source: 'measured' });
    const score = scoreProviderROI(config, signals);
    expect(score.dataAvailability).toBe('measured');
  });

  it('includes a justification mentioning the thresholds', () => {
    const config = makeConfig();
    const signals = makeSignals({ failureRate: 0.01, missingDataRate: 0.05, source: 'measured' });
    const score = scoreProviderROI(config, signals);
    expect(score.upgradeJustification.length).toBeGreaterThan(0);
    expect(score.upgradeJustification.some((j) => j.includes('adequately'))).toBe(true);
  });

  it('does NOT return hold when missingDataRate >= 0.1', () => {
    const config = makeConfig();
    const signals = makeSignals({ failureRate: 0.01, missingDataRate: 0.15, source: 'measured' });
    const score = scoreProviderROI(config, signals);
    expect(score.upgradeRecommendation).not.toBe('hold');
  });
});

// ---------------------------------------------------------------------------
// scoreProviderROI — 'unknown' path (estimated signals)
// ---------------------------------------------------------------------------

describe('scoreProviderROI - unknown (estimated source)', () => {
  it('returns unknown when source is estimated', () => {
    const config = makeConfig({ qualityDelta: 'high' });
    const signals = makeSignals({ failureRate: 0.1, source: 'estimated' });
    const score = scoreProviderROI(config, signals);
    expect(score.upgradeRecommendation).toBe('unknown');
  });

  it('sets dataAvailability to estimated when source is estimated', () => {
    const config = makeConfig();
    const signals = makeSignals({ source: 'estimated' });
    const score = scoreProviderROI(config, signals);
    expect(score.dataAvailability).toBe('estimated');
  });

  it('includes a justification mentioning instrumentation', () => {
    const config = makeConfig();
    const signals = makeSignals({ source: 'estimated' });
    const score = scoreProviderROI(config, signals);
    expect(
      score.upgradeJustification.some((j) => j.toLowerCase().includes('estimated')),
    ).toBe(true);
  });

  it('returns unknown even if failureRate would trigger consider on measured signals', () => {
    const config = makeConfig({ qualityDelta: 'high' });
    // Would be 'consider' if measured, but source is estimated
    const signals: ProviderDemandSignals = {
      dailyRequestCount: 500,
      failureRate: 0.5,
      missingDataRate: 0.3,
      staleCacheHitRate: 0.4,
      source: 'estimated',
    };
    const score = scoreProviderROI(config, signals);
    expect(score.upgradeRecommendation).toBe('unknown');
    expect(score.dataAvailability).toBe('estimated');
  });
});

// ---------------------------------------------------------------------------
// scoreProviderROI — 'not-needed' path
// ---------------------------------------------------------------------------

describe('scoreProviderROI - not-needed', () => {
  it('returns not-needed when daily requests and failure rate are both zero', () => {
    const config = makeConfig();
    const signals = makeSignals({
      dailyRequestCount: 0,
      failureRate: 0,
      source: 'measured',
    });
    const score = scoreProviderROI(config, signals);
    expect(score.upgradeRecommendation).toBe('not-needed');
  });
});

// ---------------------------------------------------------------------------
// scoreProviderROI — score shape
// ---------------------------------------------------------------------------

describe('scoreProviderROI - output shape', () => {
  it('always includes providerId matching config', () => {
    const config = makeConfig({ providerId: 'dexscreener' });
    const signals = makeSignals({ source: 'estimated' });
    const score = scoreProviderROI(config, signals);
    expect(score.providerId).toBe('dexscreener');
  });

  it('always includes at least one justification entry', () => {
    const config = makeConfig();
    const signals = makeSignals({ source: 'estimated' });
    const score = scoreProviderROI(config, signals);
    expect(score.upgradeJustification.length).toBeGreaterThan(0);
  });

  it('reflects monthlyCostUsd from config', () => {
    const config = makeConfig({ monthlyCostUsd: 99 });
    const signals = makeSignals({ source: 'estimated' });
    const score = scoreProviderROI(config, signals);
    expect(score.estimatedMonthlyCostUsd).toBe(99);
  });
});

// ---------------------------------------------------------------------------
// normalizePlanId — backward compat (Phase 07, verify still passes)
// ---------------------------------------------------------------------------

describe('normalizePlanId - backward compat', () => {
  it('maps starter to intro', () => {
    expect(normalizePlanId('starter')).toBe('intro');
  });

  it('maps elite to premium', () => {
    expect(normalizePlanId('elite')).toBe('premium');
  });

  it('leaves intro unchanged', () => {
    expect(normalizePlanId('intro')).toBe('intro');
  });

  it('leaves pro unchanged', () => {
    expect(normalizePlanId('pro')).toBe('pro');
  });

  it('leaves premium unchanged', () => {
    expect(normalizePlanId('premium')).toBe('premium');
  });

  it('PLAN_ALIAS maps starter to intro', () => {
    expect(PLAN_ALIAS['starter']).toBe('intro');
  });

  it('PLAN_ALIAS maps elite to premium', () => {
    expect(PLAN_ALIAS['elite']).toBe('premium');
  });
});
