'use client';

/**
 * TerminalPanel — shared panel wrapper for the workspace.
 *
 * Header: title · source · "Updated Xs ago" · pause/refresh · expand-to-fullscreen.
 * Body: skeleton / empty / error states are supplied by the panel children.
 */

import * as React from 'react';
import { Pause, Play, RefreshCw, Maximize2, Minimize2, X } from 'lucide-react';
import { cn } from '@/lib/cn';
import { useReducedMotionSafe } from '@/lib/motion';

export interface TerminalPanelProps {
  title: string;
  source: string;
  /** Unix ms of the last successful data update (0 = never). */
  updatedAt: number;
  paused: boolean;
  onTogglePause: () => void;
  onRefresh: () => void;
  /** When true, render the fullscreen overlay instead of the grid cell. */
  expanded: boolean;
  onToggleExpand: () => void;
  onClose?: () => void;
  children: React.ReactNode;
  className?: string;
}

/** "Updated 12s ago" — ticks every second while mounted. */
function useUpdatedAgo(updatedAt: number): string | null {
  const [, force] = React.useReducer((n: number) => n + 1, 0);
  React.useEffect(() => {
    if (!updatedAt) return;
    const id = window.setInterval(force, 1000);
    return () => window.clearInterval(id);
  }, [updatedAt]);

  if (!updatedAt) return null;
  const seconds = Math.max(0, Math.round((Date.now() - updatedAt) / 1000));
  if (seconds < 60) return `Updated ${seconds}s ago`;
  const minutes = Math.round(seconds / 60);
  return `Updated ${minutes}m ago`;
}

export function TerminalPanel({
  title,
  source,
  updatedAt,
  paused,
  onTogglePause,
  onRefresh,
  expanded,
  onToggleExpand,
  onClose,
  children,
  className,
}: TerminalPanelProps) {
  const updatedAgo = useUpdatedAgo(updatedAt);
  const reduced = useReducedMotionSafe();

  const header = (
    <div className="flex items-center gap-2 border-b border-gh-border-subtle px-3 py-2">
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="truncate text-xs font-semibold text-gh-text">{title}</span>
          <span
            className={cn(
              'h-1.5 w-1.5 rounded-full flex-shrink-0',
              paused ? 'bg-gh-muted' : 'bg-positive animate-pulse',
            )}
            aria-label={paused ? 'paused' : 'live'}
          />
        </div>
        <div className="truncate text-[10px] text-gh-subtle">
          Source: {source}
          {updatedAgo ? ` · ${updatedAgo}` : ' · no data yet'}
        </div>
      </div>

      <div className="flex items-center gap-0.5 text-gh-muted">
        <button
          onClick={onTogglePause}
          className="rounded p-1.5 hover:bg-gh-card-hover hover:text-gh-text transition-colors"
          aria-label={paused ? 'Resume panel updates' : 'Pause panel updates'}
          title={paused ? 'Resume' : 'Pause'}
        >
          {paused ? <Play size={13} /> : <Pause size={13} />}
        </button>
        <button
          onClick={onRefresh}
          className="rounded p-1.5 hover:bg-gh-card-hover hover:text-gh-text transition-colors"
          aria-label="Refresh panel data"
          title="Refresh"
        >
          <RefreshCw size={13} className={paused ? '' : 'animate-none'} />
        </button>
        <button
          onClick={onToggleExpand}
          className="rounded p-1.5 hover:bg-gh-card-hover hover:text-gh-text transition-colors"
          aria-label={expanded ? 'Collapse panel' : 'Expand panel to fullscreen'}
          title={expanded ? 'Collapse' : 'Expand'}
        >
          {expanded ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
        </button>
        {onClose && (
          <button
            onClick={onClose}
            className="rounded p-1.5 hover:bg-gh-card-hover hover:text-gh-text transition-colors"
            aria-label="Remove panel from workspace"
            title="Remove"
          >
            <X size={13} />
          </button>
        )}
      </div>
    </div>
  );

  const body = (
    <div className={cn('min-h-0 flex-1 overflow-auto', className)}>{children}</div>
  );

  if (expanded) {
    return (
      <div
        className={cn(
          'fixed inset-0 z-[80] flex flex-col border-b border-gh-border bg-gh-surface',
          !reduced && 'animate-scale-in',
        )}
        role="region"
        aria-label={`${title} (expanded)`}
      >
        {header}
        {body}
      </div>
    );
  }

  return (
    <section
      className="flex h-full min-h-[220px] flex-col rounded-lg border border-gh-border bg-gh-surface"
      aria-label={title}
    >
      {header}
      {body}
    </section>
  );
}
