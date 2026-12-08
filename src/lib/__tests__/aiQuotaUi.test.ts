/**
 * AI quota UI state mapping — 429 handling (prompt 08 acceptance).
 */
import { describe, it, expect } from 'vitest';
import { resolveAiQuotaUiState } from '../../content/ai';

const RESET = 1735689600000; // fixed epoch

describe('resolveAiQuotaUiState', () => {
  it('maps a 200 response with quotaRemaining to active', () => {
    const s = resolveAiQuotaUiState(200, { quotaRemaining: 2, quotaResetAt: RESET });
    expect(s).toEqual({ kind: 'active', remaining: 2 });
  });

  it('maps a 429 response to exceeded with resetAt', () => {
    const s = resolveAiQuotaUiState(429, { remaining: 0, resetAt: RESET });
    expect(s).toEqual({ kind: 'exceeded', resetAt: RESET });
  });

  it('falls back to the success payload resetAt when 429 omits resetAt', () => {
    const s = resolveAiQuotaUiState(429, { quotaRemaining: 0, quotaResetAt: RESET });
    expect(s).toEqual({ kind: 'exceeded', resetAt: RESET });
  });

  it('remaining 0 on a 200 becomes exceeded', () => {
    const s = resolveAiQuotaUiState(200, { quotaRemaining: 0, quotaResetAt: RESET });
    expect(s.kind).toBe('exceeded');
  });

  it('no quota fields → idle', () => {
    expect(resolveAiQuotaUiState(200, {})).toEqual({ kind: 'idle' });
  });
});
