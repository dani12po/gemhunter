/**
 * Activity log tests — schema, max-20 cap, corruption safety.
 * Vitest runs in node env; storage lib falls back to the in-memory store.
 */
import { describe, it, expect, beforeEach } from 'vitest';
import {
  logActivity,
  getRecentActivity,
  clearActivity,
  MAX_ACTIVITY_ENTRIES,
  ActivitySchema,
} from '../activity';
import { storageSet, storageGet } from '../storage';
import { z } from 'zod';

const SIG = 'x'.repeat(64);

describe('activity schema', () => {
  it('accepts a valid entry', () => {
    const r = ActivitySchema.safeParse({
      type: 'swap',
      signature: SIG,
      label: 'SOL → USDC',
      createdAt: Date.now(),
    });
    expect(r.success).toBe(true);
  });

  it('rejects an unknown activity type', () => {
    const r = ActivitySchema.safeParse({
      type: 'airdrop',
      signature: SIG,
      label: 'x',
      createdAt: Date.now(),
    });
    expect(r.success).toBe(false);
  });

  it('rejects a short signature', () => {
    const r = ActivitySchema.safeParse({
      type: 'swap',
      signature: 'short',
      label: 'x',
      createdAt: Date.now(),
    });
    expect(r.success).toBe(false);
  });
});

describe('logActivity / getRecentActivity', () => {
  beforeEach(() => {
    clearActivity();
  });

  it('appends and reads back an entry', () => {
    expect(logActivity('swap', SIG, 'SOL → USDC')).toBe(true);
    const list = getRecentActivity();
    expect(list).toHaveLength(1);
    expect(list[0].type).toBe('swap');
    expect(list[0].label).toBe('SOL → USDC');
  });

  it('caps the log at 20 entries, newest first', () => {
    for (let i = 0; i < MAX_ACTIVITY_ENTRIES + 5; i++) {
      logActivity('burn-lp', `${SIG}${i}`.slice(0, 64), `burn ${i}`);
    }
    const list = getRecentActivity();
    expect(list).toHaveLength(MAX_ACTIVITY_ENTRIES);
    expect(list[0].label).toBe(`burn ${MAX_ACTIVITY_ENTRIES + 4}`);
  });

  it('ignores invalid input without throwing', () => {
    expect(() => logActivity('swap', 'not-a-signature', 'x')).not.toThrow();
    expect(logActivity('swap', 'not-a-signature', 'x')).toBe(false);
    expect(getRecentActivity()).toHaveLength(0);
  });

  it('returns [] when the stored payload is corrupt', () => {
    storageSet('gem_activity_v1', z.unknown(), 'not-json-validated' as unknown);
    // Overwrite raw with an envelope holding garbage data
    const CorruptSchema = z.array(z.string());
    storageSet('gem_activity_v1', CorruptSchema, ['garbage'] as unknown as never);
    expect(getRecentActivity()).toEqual([]);
  });
});

describe('watchlist corruption safety', () => {
  it('returns [] for a corrupt watchlist payload', () => {
    const key = 'gem_watchlist_v1';
    const CorruptSchema = z.array(z.string());
    storageSet(key, CorruptSchema, ['addr1', 123 as unknown as string]);
    const r = storageGet(key, z.array(z.string()), []);
    // storageGet validates: a number element fails z.string() → default
    expect(r).toEqual([]);
  });
});
