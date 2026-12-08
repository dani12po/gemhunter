/**
 * PlanComparison data tests — the feature matrix is derived from the server
 * quota constants (single source of truth), not hardcoded UI numbers.
 */
import { describe, it, expect } from 'vitest';
import { buildPlanFeatureMatrix } from '../../content/subscription';
import { AI_DAILY_QUOTAS, MCP_DAILY_QUOTAS } from '../quota-limits';

describe('buildPlanFeatureMatrix (mock plans)', () => {
  const rows = buildPlanFeatureMatrix(AI_DAILY_QUOTAS, MCP_DAILY_QUOTAS);

  it('has a row per feature with 4 plan values', () => {
    for (const row of rows) {
      expect(row.label).toBeTruthy();
      expect(row.values).toHaveLength(4);
    }
  });

  it('derives AI quotas from the constants', () => {
    const ai = rows.find((r) => r.label === 'AI requests/day');
    expect(ai?.values).toEqual(['3', '20', '100', '400']);
  });

  it('derives MCP quotas from the constants', () => {
    const mcp = rows.find((r) => r.label === 'MCP calls/day');
    expect(mcp?.values).toEqual(['10', '100', '1,000', '5,000']);
  });

  it('marks swap preparation as pro/elite only', () => {
    const swap = rows.find((r) => r.label === 'Swap preparation');
    expect(swap?.values).toEqual(['no', 'no', 'yes', 'yes']);
  });

  it('marks batch security reports as elite only', () => {
    const batch = rows.find((r) => r.label === 'Batch security reports');
    expect(batch?.values).toEqual(['no', 'no', 'no', 'yes']);
  });
});
