/**
 * src/hooks/useTerminalScheduler.ts
 *
 * React bridge for the shared TerminalScheduler.
 * Panels subscribe once per mount; on unmount the ref-count is decremented.
 *
 * Usage:
 *   const { paused, setPaused, refresh } = useTerminalScheduler({
 *     key: 'market:feed',
 *     fetchFn: async () => { ... return 0; }, // 0 = ok, 429 = backoff
 *     intervalMs: 15_000,
 *   });
 */

'use client';

import { useEffect, useCallback, useState, useRef } from 'react';
import { getScheduler, type FetchOutcome } from '@/lib/terminal/scheduler';
import type { TaskKey } from '@/lib/terminal/scheduler';

export interface UseTerminalSchedulerOptions {
  key: TaskKey;
  fetchFn: () => Promise<FetchOutcome>;
  intervalMs: number;
  /** If false, the task is registered but not started. Default: true. */
  enabled?: boolean;
}

export interface UseTerminalSchedulerResult {
  paused: boolean;
  setPaused: (p: boolean) => void;
  refresh: () => void;
}

export function useTerminalScheduler({
  key,
  fetchFn,
  intervalMs,
  enabled = true,
}: UseTerminalSchedulerOptions): UseTerminalSchedulerResult {
  const [paused, setPausedState] = useState(false);
  const detachRef = useRef<(() => void) | null>(null);
  const scheduler = getScheduler();

  useEffect(() => {
    if (!enabled) return;

    const detach = scheduler.register(key, fetchFn, intervalMs);
    detachRef.current = detach;
    return () => {
      detach();
      detachRef.current = null;
    };
    // fetchFn and intervalMs intentionally omitted: they are stable per-panel
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, enabled]);

  const setPaused = useCallback(
    (p: boolean) => {
      setPausedState(p);
      if (p) scheduler.pause(key);
      else scheduler.resume(key);
    },
    [scheduler, key],
  );

  const refresh = useCallback(() => {
    if (!paused) scheduler.refresh(key);
  }, [scheduler, key, paused]);

  return { paused, setPaused, refresh };
}
