/**
 * src/lib/terminal/layout.ts
 *
 * Terminal workspace layout model + persistence.
 *
 * - Versioned schema (v1) stored via storage.ts
 * - Corrupt / absent / unknown data → fallback to the Scalper preset
 * - Three presets: Scalper, Researcher, Watchlist
 */

import { z } from 'zod';
import { storageGet, storageSet } from '@/lib/storage';

// ── Panel identity ───────────────────────────────────────────────────────────

export const PANEL_IDS = [
  'market-pulse',
  'movers',
  'watchlist',
  'token-focus',
  'holders',
  'whale-feed',
  'liquidity',
  'risk-evidence',
  'provider-health',
] as const;

export type PanelId = (typeof PANEL_IDS)[number];

/** Relative width class for the CSS grid. */
export type PanelSize = 'sm' | 'md' | 'lg' | 'xl';

export interface PanelLayoutItem {
  id: PanelId;
  size: PanelSize;
}

// ── Presets ───────────────────────────────────────────────────────────────────

export type TerminalPresetId = 'scalper' | 'researcher' | 'watchlist';

export interface TerminalPreset {
  id: TerminalPresetId;
  label: string;
  description: string;
  panels: PanelLayoutItem[];
}

export const TERMINAL_PRESETS: Record<TerminalPresetId, TerminalPreset> = {
  scalper: {
    id: 'scalper',
    label: 'Scalper',
    description: 'Fast movers, market pulse, and the focused token side by side.',
    panels: [
      { id: 'market-pulse', size: 'md' },
      { id: 'movers', size: 'lg' },
      { id: 'token-focus', size: 'lg' },
      { id: 'watchlist', size: 'md' },
      { id: 'whale-feed', size: 'md' },
    ],
  },
  researcher: {
    id: 'researcher',
    label: 'Researcher',
    description: 'Deep-dive: risk evidence, holders, liquidity, provider health.',
    panels: [
      { id: 'movers', size: 'lg' },
      { id: 'token-focus', size: 'lg' },
      { id: 'risk-evidence', size: 'md' },
      { id: 'holders', size: 'md' },
      { id: 'liquidity', size: 'md' },
      { id: 'provider-health', size: 'sm' },
    ],
  },
  watchlist: {
    id: 'watchlist',
    label: 'Watchlist',
    description: 'Track saved tokens with local threshold alerts.',
    panels: [
      { id: 'watchlist', size: 'lg' },
      { id: 'market-pulse', size: 'md' },
      { id: 'liquidity', size: 'md' },
      { id: 'provider-health', size: 'sm' },
    ],
  },
};

export const DEFAULT_PRESET: TerminalPreset = TERMINAL_PRESETS.scalper;

// ── Schema ───────────────────────────────────────────────────────────────────

const SizeSchema = z.enum(['sm', 'md', 'lg', 'xl']);
const PanelItemSchema = z.object({
  id: z.enum(PANEL_IDS),
  size: SizeSchema,
});
const PanelItemsSchema = z.array(PanelItemSchema).min(1);

export const TerminalLayoutSchema = z.object({
  preset: z.enum(['scalper', 'researcher', 'watchlist']),
  panels: PanelItemsSchema,
});
export type TerminalLayout = z.infer<typeof TerminalLayoutSchema>;

const LAYOUT_KEY = 'gem_terminal_layout';

/** Human-readable metadata for each panel (titles, sources). */
export const PANEL_META: Record<PanelId, { title: string; source: string }> = {
  'market-pulse': { title: 'Market Pulse', source: 'DexScreener (via /api/market)' },
  movers: { title: 'Movers & New Pairs', source: 'DexScreener (via /api/market)' },
  watchlist: { title: 'Watchlist', source: 'DexScreener (local alerts)' },
  'token-focus': { title: 'Token Focus', source: 'GeckoTerminal + DexScreener' },
  holders: { title: 'Holders & Concentration', source: 'Solana RPC' },
  'whale-feed': { title: 'Large Transactions', source: 'Solana RPC' },
  liquidity: { title: 'Liquidity Monitor', source: 'DexScreener' },
  'risk-evidence': { title: 'Risk Evidence', source: 'Heuristic scoring' },
  'provider-health': { title: 'Provider Health', source: 'In-memory circuit state' },
};

// ── Validation & fallback ─────────────────────────────────────────────────────

/**
 * Validate an arbitrary layout value. Returns null when invalid
 * (duplicate panels, empty, unknown ids, bad sizes).
 */
export function validateTerminalLayout(value: unknown): TerminalLayout | null {
  const result = TerminalLayoutSchema.safeParse(value);
  if (!result.success) return null;

  const ids = result.data.panels.map((p) => p.id);
  if (new Set(ids).size !== ids.length) return null;
  return result.data;
}

/** The Scalper preset as a fresh layout object. */
export function fallbackLayout(): TerminalLayout {
  return {
    preset: DEFAULT_PRESET.id,
    panels: DEFAULT_PRESET.panels.map((p) => ({ ...p })),
  };
}

// ── Persistence ──────────────────────────────────────────────────────────────

export function loadTerminalLayout(): TerminalLayout {
  const stored = storageGet(LAYOUT_KEY, TerminalLayoutSchema, null as unknown as TerminalLayout);
  const validated = stored === null ? null : validateTerminalLayout(stored);
  // Corrupt / absent / invalid data → Scalper fallback
  if (!validated) return fallbackLayout();
  return validated;
}

export function saveTerminalLayout(layout: TerminalLayout): boolean {
  const validated = validateTerminalLayout(layout);
  if (!validated) return false;
  return storageSet(LAYOUT_KEY, TerminalLayoutSchema, validated);
}

/** Panels present in the preset but missing from a saved layout (add/remove support). */
export function missingPanels(layout: TerminalLayout): PanelId[] {
  const present = new Set(layout.panels.map((p) => p.id));
  return PANEL_IDS.filter((id) => !present.has(id));
}
