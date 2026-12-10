/**
 * src/lib/storage.ts
 *
 * Type-safe localStorage with zod schema validation + schema versioning.
 * - Every `get` falls back to the default if the stored value is absent, corrupt,
 *   or mismatches the current schema version.
 * - Every `set` / `get` is wrapped in try/catch — private-mode or quota errors
 *   are silently swallowed (R7, LARANGAN: no localStorage without try/catch).
 * - In-memory fallback when localStorage is unavailable (SSR / test).
 */

import { z } from 'zod';

// ── Schema version ────────────────────────────────────────────────────────────

const CURRENT_VERSION = 1;

interface StoredEnvelope<T> {
  v: number;
  data: T;
}

// ── In-memory fallback (SSR, tests) ──────────────────────────────────────────

const memStore = new Map<string, string>();

function rawGet(key: string): string | null {
  try {
    if (typeof window === 'undefined') return memStore.get(key) ?? null;
    return localStorage.getItem(key);
  } catch {
    return memStore.get(key) ?? null;
  }
}

function rawSet(key: string, value: string): void {
  try {
    if (typeof window === 'undefined') {
      memStore.set(key, value);
      return;
    }
    localStorage.setItem(key, value);
  } catch {
    memStore.set(key, value);
  }
}

function rawRemove(key: string): void {
  try {
    if (typeof window === 'undefined') {
      memStore.delete(key);
      return;
    }
    localStorage.removeItem(key);
  } catch {
    memStore.delete(key);
  }
}

// ── Core typed helpers ────────────────────────────────────────────────────────

/**
 * Read a versioned, zod-validated value from localStorage.
 * Returns `defaultValue` if key is absent, the value is corrupt,
 * version mismatches, or schema validation fails.
 */
export function storageGet<T>(
  key: string,
  schema: z.ZodType<T>,
  defaultValue: T,
): T {
  const raw = rawGet(key);
  if (raw === null) return defaultValue;

  try {
    const envelope = JSON.parse(raw) as StoredEnvelope<unknown>;
    if (!envelope || typeof envelope !== 'object' || envelope.v !== CURRENT_VERSION) {
      return defaultValue;
    }
    const result = schema.safeParse(envelope.data);
    if (!result.success) return defaultValue;
    return result.data;
  } catch {
    return defaultValue;
  }
}

/**
 * Write a versioned, zod-validated value to localStorage.
 * Returns false if the value fails schema validation; otherwise true (even if
 * the write itself is silently swallowed by try/catch).
 */
export function storageSet<T>(
  key: string,
  schema: z.ZodType<T>,
  value: T,
): boolean {
  const result = schema.safeParse(value);
  if (!result.success) return false;

  const envelope: StoredEnvelope<T> = { v: CURRENT_VERSION, data: result.data };
  try {
    rawSet(key, JSON.stringify(envelope));
  } catch {
    // quota exceeded or other write error — silently ignore
  }
  return true;
}

/** Remove a key (safe — ignores errors). */
export function storageRemove(key: string): void {
  rawRemove(key);
}

/** Clear all keys matching a prefix (safe). */
export function storageClear(prefix: string): void {
  try {
    if (typeof window === 'undefined') {
      for (const key of memStore.keys()) {
        if (key.startsWith(prefix)) memStore.delete(key);
      }
      return;
    }
    const toRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(prefix)) toRemove.push(k);
    }
    toRemove.forEach((k) => localStorage.removeItem(k));
  } catch {
    // ignore
  }
}

// ── Trading settings schema ───────────────────────────────────────────────────

export const SlippagePresetSchema = z.enum(['0.5', '1', '2', '3', '5', 'custom']);
export type SlippagePreset = z.infer<typeof SlippagePresetSchema>;

export const TradingSettingsSchema = z.object({
  slippagePreset: SlippagePresetSchema,
  customSlippageBps: z.number().min(0).max(5000),
  priorityFee: z.enum(['auto', 'off']),
  confirmBeforeSwap: z.boolean(),
});
export type TradingSettings = z.infer<typeof TradingSettingsSchema>;

export const DEFAULT_TRADING_SETTINGS: TradingSettings = {
  slippagePreset: '1',
  customSlippageBps: 100,
  priorityFee: 'auto',
  confirmBeforeSwap: true,
};

export const TRADING_SETTINGS_KEY = 'gem_trading_settings';

export function getTradingSettings(): TradingSettings {
  return storageGet(TRADING_SETTINGS_KEY, TradingSettingsSchema, DEFAULT_TRADING_SETTINGS);
}

export function setTradingSettings(value: TradingSettings): boolean {
  return storageSet(TRADING_SETTINGS_KEY, TradingSettingsSchema, value);
}

// ── Notification settings schema ─────────────────────────────────────────────

export const NotificationSettingsSchema = z.object({
  browserNotificationsEnabled: z.boolean(),
});
export type NotificationSettings = z.infer<typeof NotificationSettingsSchema>;

export const DEFAULT_NOTIFICATION_SETTINGS: NotificationSettings = {
  browserNotificationsEnabled: false,
};

export const NOTIFICATION_SETTINGS_KEY = 'gem_notification_settings';

export function getNotificationSettings(): NotificationSettings {
  return storageGet(
    NOTIFICATION_SETTINGS_KEY,
    NotificationSettingsSchema,
    DEFAULT_NOTIFICATION_SETTINGS,
  );
}

export function setNotificationSettings(value: NotificationSettings): boolean {
  return storageSet(NOTIFICATION_SETTINGS_KEY, NotificationSettingsSchema, value);
}

// ── Clear user data (scanner filter, watchlist, settings) ────────────────────

/** Keys to clear for the "Clear local data" feature. */
export const USER_DATA_PREFIXES = [
  'scanner_filter',
  'scanner_persisted_tokens',
  'gem_trading_settings',
  'gem_notification_settings',
  'gem_sidebar_collapsed',
  'gem_watchlist',
  'gem_activity',
  // P05 terminal workspace keys
  'gem_terminal_layout',
  'gem_watchlist_alerts',
  'gem_command_recent',
];

export function clearAllUserData(): void {
  USER_DATA_PREFIXES.forEach((prefix) => storageClear(prefix));
  // Also clear exact keys that might not use prefix
  USER_DATA_PREFIXES.forEach((key) => storageRemove(key));
}
