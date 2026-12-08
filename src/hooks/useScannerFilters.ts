/**
 * useScannerFilters — scanner filter state persisted to localStorage.
 *
 * R7 compliance: migrates from legacy keys 'scanner_filter' and
 * 'scanner_persisted_tokens' to the new storage.ts schema.
 */

import { useState, useEffect, useCallback } from 'react';
import { z } from 'zod';
import { storageGet, storageSet, storageRemove } from '@/lib/storage';
import { PRESETS } from '@/lib/constants';
import type { FilterData } from '@/lib/types';

// ── Zod schema ────────────────────────────────────────────────────────────────

export const FilterDataSchema = z.object({
  liquidityMin: z.number().min(0),
  volumeMin: z.number().min(0),
  ageMaxJam: z.number().min(0),
  delta1jMin: z.number(),
  txnMin: z.number().min(0),
  mcapMax: z.number().min(0),
  liqMax: z.number().min(0),
  riskLevel: z.enum(['ALL', 'LOW', 'MEDIUM', 'HIGH']),
});

const FILTER_KEY = 'gem_scanner_filter_v1';

// ── Legacy migration (R7) ────────────────────────────────────────────────────

function migrateLegacyFilter(): FilterData | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem('scanner_filter');
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    // Legacy v1 envelope: { v: 1, data: FilterData }
    if (
      parsed !== null &&
      typeof parsed === 'object' &&
      'v' in (parsed as object) &&
      (parsed as { v: unknown }).v === 1 &&
      'data' in (parsed as object)
    ) {
      const result = FilterDataSchema.safeParse((parsed as { v: 1; data: unknown }).data);
      if (result.success) return result.data;
    }
    // Plain object without envelope
    const result = FilterDataSchema.safeParse(parsed);
    if (result.success) return result.data;
  } catch {
    // ignore
  }
  return null;
}

/** Remove legacy keys after migration */
function cleanupLegacyKeys(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem('scanner_filter');
    localStorage.removeItem('scanner_persisted_tokens');
  } catch {
    // ignore
  }
}

// ── Hook ─────────────────────────────────────────────────────────────────────

export function useScannerFilters(defaultPreset = 'gem') {
  const defaultFilter = PRESETS[defaultPreset] ?? PRESETS.gem;

  const [filter, setFilterState] = useState<FilterData>(() => {
    // 1. Try new key
    const stored = storageGet(FILTER_KEY, FilterDataSchema, null as unknown as FilterData);
    if (stored !== null) return stored;

    // 2. Migrate from legacy key
    const legacy = migrateLegacyFilter();
    if (legacy) {
      storageSet(FILTER_KEY, FilterDataSchema, legacy);
      cleanupLegacyKeys();
      return legacy;
    }

    return defaultFilter as FilterData;
  });

  const [preset, setPreset] = useState(defaultPreset);

  // Persist on change
  useEffect(() => {
    storageSet(FILTER_KEY, FilterDataSchema, filter);
  }, [filter]);

  const setFilter = useCallback((f: FilterData) => {
    setFilterState(f);
  }, []);

  const setPresetValue = useCallback(
    (p: string) => {
      setPreset(p);
      const presetFilter = PRESETS[p as keyof typeof PRESETS];
      if (presetFilter) {
        setFilterState(presetFilter as FilterData);
      }
    },
    [],
  );

  const resetFilter = useCallback(() => {
    setFilterState(defaultFilter as FilterData);
    setPreset(defaultPreset);
  }, [defaultFilter, defaultPreset]);

  const clearPersistedFilter = useCallback(() => {
    storageRemove(FILTER_KEY);
  }, []);

  return {
    filter,
    setFilter,
    preset,
    setPreset,
    setPresetValue,
    resetFilter,
    clearPersistedFilter,
  };
}
