'use client';

/**
 * Terminal workspace — Bloomberg-style monitoring panels (P05).
 *
 * - CSS Grid workspace (no react-grid-layout — bundle-size justified)
 * - Presets: Scalper / Researcher / Watchlist
 * - Layout persisted to localStorage (versioned, corrupt → Scalper fallback)
 * - Mobile: single-column stacked panels
 * - ?token= search param hands off a token selection from the command bar
 */

import * as React from 'react';
import { useSearchParams } from 'next/navigation';
import { Plus, LayoutGrid, Monitor, Eye, X } from 'lucide-react';
import { TerminalProvider, useTerminal } from '@/components/terminal/context';
import { CommandBar } from '@/components/terminal/CommandBar';
import { MarketPulsePanel } from '@/components/terminal/panels/MarketPulsePanel';
import { MoversPanel } from '@/components/terminal/panels/MoversPanel';
import { WatchlistPanel } from '@/components/terminal/panels/WatchlistPanel';
import { TokenFocusPanel } from '@/components/terminal/panels/TokenFocusPanel';
import { HoldersPanel } from '@/components/terminal/panels/HoldersPanel';
import { WhaleFeedPanel } from '@/components/terminal/panels/WhaleFeedPanel';
import { LiquidityMonitorPanel } from '@/components/terminal/panels/LiquidityMonitorPanel';
import { RiskEvidencePanel } from '@/components/terminal/panels/RiskEvidencePanel';
import { ProviderHealthPanel } from '@/components/terminal/panels/ProviderHealthPanel';
import {
  PANEL_META,
  TERMINAL_PRESETS,
  fallbackLayout,
  loadTerminalLayout,
  saveTerminalLayout,
  missingPanels,
  type PanelId,
  type PanelSize,
  type TerminalLayout,
  type TerminalPreset,
  type TerminalPresetId,
} from '@/lib/terminal/layout';
import type { TokenData } from '@/lib/types';
import { cn } from '@/lib/cn';
const PANEL_COMPONENTS: Record<PanelId, React.ComponentType> = {
  'market-pulse': MarketPulsePanel,
  movers: MoversPanel,
  watchlist: WatchlistPanel,
  'token-focus': TokenFocusPanel,
  holders: HoldersPanel,
  'whale-feed': WhaleFeedPanel,
  liquidity: LiquidityMonitorPanel,
  'risk-evidence': RiskEvidencePanel,
  'provider-health': ProviderHealthPanel,
};

const SIZE_CLASS: Record<PanelSize, string> = {
  sm: 'col-span-1',
  md: 'col-span-1 xl:col-span-1',
  lg: 'col-span-1 xl:col-span-2',
  xl: 'col-span-1 xl:col-span-3',
};

const GRID_COLS_CLASS = 'grid-cols-1 md:grid-cols-2 xl:grid-cols-3';

/** Resolve ?token= handoff → select it in the workspace. */
function TokenParamHandler() {
  const { selectToken } = useTerminal();
  const searchParams = useSearchParams();

  React.useEffect(() => {
    const token = searchParams.get('token');
    if (!token) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`/api/market/token/${encodeURIComponent(token)}`);
        if (!res.ok) return;
        const json = (await res.json()) as { token: TokenData };
        if (!cancelled && json.token) selectToken(json.token);
      } catch {
        // ignore — user can select manually
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [searchParams, selectToken]);

  return null;
}

function TerminalWorkspace() {
  const [layout, setLayout] = React.useState<TerminalLayout>(() => fallbackLayout());
  const [addMenuOpen, setAddMenuOpen] = React.useState(false);

  // Load persisted layout on mount
  React.useEffect(() => {
    setLayout(loadTerminalLayout());
  }, []);

  // Persist on change
  const updateLayout = (next: TerminalLayout) => {
    setLayout(next);
    saveTerminalLayout(next);
  };

  const applyPreset = (presetId: TerminalPresetId) => {
    const preset = TERMINAL_PRESETS[presetId];
    updateLayout({
      preset: presetId,
      panels: preset.panels.map((p) => ({ ...p })),
    });
  };

  const removePanel = (id: PanelId) => {
    const panels = layout.panels.filter((p) => p.id !== id);
    if (panels.length === 0) return;
    updateLayout({ ...layout, panels });
  };

  const addPanel = (id: PanelId) => {
    if (layout.panels.some((p) => p.id === id)) return;
    updateLayout({ ...layout, panels: [...layout.panels, { id, size: 'md' }] });
    setAddMenuOpen(false);
  };

  const cycleSize = (id: PanelId) => {
    const order: PanelSize[] = ['sm', 'md', 'lg', 'xl'];
    updateLayout({
      ...layout,
      panels: layout.panels.map((p) =>
        p.id === id
          ? { ...p, size: order[(order.indexOf(p.size) + 1) % order.length] }
          : p,
      ),
    });
  };

  const available = missingPanels(layout);

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-1.5 text-sm font-semibold text-gh-text">
          <Monitor size={16} className="text-gh-amber" />
          Terminal
        </div>

        {/* Preset switcher */}
        <div className="flex overflow-hidden rounded border border-gh-border">
          {(Object.values(TERMINAL_PRESETS) as TerminalPreset[]).map((preset) => (
            <button
              key={preset.id}
              onClick={() => applyPreset(preset.id)}
              title={preset.description}
              className={cn(
                'px-3 py-1.5 text-xs transition-colors',
                layout.preset === preset.id
                  ? 'bg-gh-amber font-semibold text-gh-bg'
                  : 'bg-gh-surface text-gh-muted hover:text-gh-text',
              )}
              aria-pressed={layout.preset === preset.id}
            >
              {preset.label}
            </button>
          ))}
        </div>

        <div className="flex-1" />

        {/* Add panel */}
        <div className="relative">
          <button
            onClick={() => setAddMenuOpen((o) => !o)}
            disabled={available.length === 0}
            className="flex items-center gap-1.5 rounded border border-gh-border bg-gh-surface px-2.5 py-1.5 text-xs text-gh-muted hover:text-gh-text disabled:opacity-40 transition-colors"
            aria-label="Add panel to workspace"
            aria-expanded={addMenuOpen}
          >
            <Plus size={12} /> Panel
          </button>
          {addMenuOpen && available.length > 0 && (
            <div className="absolute right-0 z-20 mt-1 w-56 rounded border border-gh-border bg-gh-surface shadow-modal">
              {available.map((id) => (
                <button
                  key={id}
                  onClick={() => addPanel(id)}
                  className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs text-gh-text hover:bg-gh-card-hover"
                >
                  <LayoutGrid size={12} className="text-gh-subtle" />
                  <span className="flex-1">{PANEL_META[id].title}</span>
                  <Eye size={11} className="text-gh-subtle" />
                </button>
              ))}
            </div>
          )}
        </div>

        <CommandBar />
      </div>

      {/* Workspace grid */}
      <div className={cn('grid gap-3', GRID_COLS_CLASS)}>
        {layout.panels.map((panel) => {
          const Panel = PANEL_COMPONENTS[panel.id];
          return (
            <div
              key={panel.id}
              className={cn(
                'min-h-[240px] [&>section]:h-full',
                SIZE_CLASS[panel.size],
              )}
            >
              <div className="flex h-full flex-col">
                <div className="flex-1 min-h-0">
                  <Panel />
                </div>
                {/* Panel footer controls: resize / remove */}
                <div className="mt-1 flex items-center justify-end gap-1 text-[9px] text-gh-subtle">
                  <button
                    onClick={() => cycleSize(panel.id)}
                    className="rounded px-1 py-0.5 hover:text-gh-text"
                    title="Cycle panel width"
                  >
                    {panel.size.toUpperCase()}
                  </button>
                  <button
                    onClick={() => removePanel(panel.id)}
                    className="rounded px-1 py-0.5 hover:text-negative"
                    title="Remove panel"
                    aria-label={`Remove ${PANEL_META[panel.id].title}`}
                  >
                    <X size={10} />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Empty workspace guard */}
      {layout.panels.length === 0 && (
        <button
          onClick={() => applyPreset('scalper')}
          className="w-full rounded-lg border border-dashed border-gh-border px-4 py-10 text-xs text-gh-muted hover:text-gh-text"
        >
          No panels — click to restore the Scalper preset
        </button>
      )}

      <React.Suspense fallback={null}>
        <TokenParamHandler />
      </React.Suspense>
    </div>
  );
}

export default function TerminalPage() {
  return (
    <TerminalProvider>
      <TerminalWorkspace />
    </TerminalProvider>
  );
}
