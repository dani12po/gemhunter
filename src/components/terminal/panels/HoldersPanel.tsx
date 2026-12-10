'use client';

/**
 * HoldersPanel — top largest accounts (Solana RPC), bar chart + SVG treemap.
 *
 * HONESTY (required by P05):
 * - Header MUST say: "Top largest accounts (Solana RPC) — not a full holder list"
 * - Cluster hints are labelled as *hints*
 *
 * P06: gated with TrialGate feature='terminal.holder_bubblemap'.
 */

import * as React from 'react';
import { TerminalPanel } from '../TerminalPanel';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { Skeleton } from '@/components/ui/Skeleton';
import { useTerminal } from '../context';
import { useTerminalPoll } from '@/hooks/useTerminalPoll';
import { TrialGate } from '@/components/entitlements/TrialGate';

interface HolderAccountResponse {
  address: string;
  amountUi: string;
  shareBps: string;
  sharePercent: string;
}

interface HoldersResponse {
  data: {
    supply: string;
    decimals: number;
    accounts: HolderAccountResponse[];
    top10ShareBps: string;
    top10SharePercent: number;
    partial: true;
    hints: string[];
  };
  updatedAt: number;
  source: string;
}

function shareBpsNum(a: HolderAccountResponse): number {
  return Number(a.shareBps);
}

function TreemapCell({ account, x, y, w, h }: { account: HolderAccountResponse; x: number; y: number; w: number; h: number }) {
  const isTop = shareBpsNum(account) >= 500; // ≥ 5% → amber flag
  return (
    <g>
      <rect
        x={x}
        y={y}
        width={Math.max(w - 1, 1)}
        height={Math.max(h - 1, 1)}
        rx={2}
        fill={isTop ? 'var(--gh-amber)' : 'var(--gh-blue)'}
        fillOpacity={isTop ? 0.75 : 0.45}
        stroke="var(--gh-border)"
      />
      {w > 44 && h > 14 && (
        <text
          x={x + 4}
          y={y + 12}
          fontSize={9}
          fill="var(--gh-text)"
          fontFamily="var(--font-mono), monospace"
        >
          {account.sharePercent}
        </text>
      )}
    </g>
  );
}

/** Simple slice-and-dice treemap of the top 10 accounts by share. */
function Treemap({ accounts }: { accounts: HolderAccountResponse[] }) {
  if (accounts.length === 0) return null;
  const W = 320;
  const H = 140;
  const totalBps = accounts.reduce((s, a) => s + shareBpsNum(a), 0);
  if (totalBps <= 0) return null;

  let x = 0;
  let y = 0;
  let w = W;
  let h = H;
  let horizontal = true;
  const cells: React.ReactNode[] = [];
  const rects = accounts.slice(0, 10);

  rects.forEach((acc, i) => {
    const frac = shareBpsNum(acc) / totalBps;
    if (i === rects.length - 1) {
      cells.push(<TreemapCell key={acc.address} account={acc} x={x} y={y} w={w} h={h} />);
      return;
    }
    if (horizontal) {
      const cw = w * frac;
      cells.push(<TreemapCell key={acc.address} account={acc} x={x} y={y} w={cw} h={h} />);
      x += cw;
      w -= cw;
    } else {
      const ch = h * frac;
      cells.push(<TreemapCell key={acc.address} account={acc} x={x} y={y} w={w} h={ch} />);
      y += ch;
      h -= ch;
    }
    horizontal = !horizontal;
  });

  return (
    <svg width="100%" viewBox={`0 0 ${W} ${H}`} className="rounded bg-gh-bg" aria-label="Top-10 accounts treemap (hints)" role="img">
      {cells}
    </svg>
  );
}

export function HoldersPanel() {
  const [expanded, setExpanded] = React.useState(false);
  const { selectedToken } = useTerminal();
  const address = selectedToken?.address ?? '';

  const { data, isLoading, isError, refetch, paused, setPaused } = useTerminalPoll<HoldersResponse>({
    taskKey: `terminal:holders:${address}`,
    queryKey: ['terminal:holders', address],
    url: `/api/terminal/holders/${encodeURIComponent(address)}`,
    intervalMs: 60_000,
    enabled: address !== '',
  });

  const accounts = data?.data.accounts ?? [];
  const updatedAt = data?.updatedAt ?? 0;

  return (
    <TrialGate feature="terminal.holder_bubblemap" resourceKey={address || 'global'}>
      <TerminalPanel
        title="Holders & Concentration"
        source="Top largest accounts (Solana RPC) — not a full holder list"
        updatedAt={address ? updatedAt : 0}
        paused={address ? paused : false}
        onTogglePause={() => address && setPaused(!paused)}
        onRefresh={() => void refetch()}
        expanded={expanded}
        onToggleExpand={() => setExpanded((e) => !e)}
      >
      {!address && (
        <EmptyState
          title="No token selected"
          description="Select a token in Movers or the command bar to view its largest accounts."
        />
      )}

      {address && isLoading && (
        <div className="space-y-2 p-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-6" />
          ))}
        </div>
      )}

      {address && isError && (
        <div className="p-3">
          <ErrorState
            message="RPC unavailable — holder data could not be fetched"
            onRetry={() => void refetch()}
          />
        </div>
      )}

      {address && data && (
        <div className="space-y-3 p-3">
          {/* Top-10 concentration */}
          <div className="flex items-baseline justify-between">
            <span className="text-xs text-gh-muted">Top-10 share</span>
            <span className="font-mono text-sm font-bold text-gh-text">
              {data.data.top10SharePercent.toFixed(2)}%
            </span>
          </div>

          {/* Bar chart */}
          <div className="space-y-1.5">
            {accounts.map((acc) => {
              const pct = shareBpsNum(acc) / 100;
              const flagged = pct >= 5;
              return (
                <div key={acc.address} className="flex items-center gap-2">
                  <code className="w-16 flex-shrink-0 truncate text-[9px] text-gh-subtle" title={acc.address}>
                    {acc.address.slice(0, 4)}…{acc.address.slice(-4)}
                  </code>
                  <div className="h-3 flex-1 overflow-hidden rounded-sm bg-gh-raised">
                    <div
                      className="h-full rounded-sm"
                      style={{
                        width: `${Math.min(pct * 8, 100)}%`,
                        backgroundColor: flagged ? 'var(--gh-amber)' : 'var(--gh-blue)',
                        opacity: flagged ? 0.9 : 0.55,
                      }}
                    />
                  </div>
                  <span className="w-14 text-right font-mono text-[10px] text-gh-muted">
                    {acc.sharePercent}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Treemap */}
          <div>
            <div className="mb-1 text-[10px] uppercase tracking-wider text-gh-subtle">
              Distribution (top 10 — hints)
            </div>
            <Treemap accounts={accounts} />
          </div>

          {/* Hints — labelled as hints, not verified identities */}
          <ul className="space-y-0.5">
            {data.data.hints.map((h, i) => (
              <li key={i} className="text-[10px] text-gh-subtle">• {h}</li>
            ))}
          </ul>
        </div>
      )}
    </TerminalPanel>
    </TrialGate>
  );
}
