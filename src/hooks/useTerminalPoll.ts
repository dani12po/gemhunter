'use client';

/**
 * src/hooks/useTerminalPoll.ts
 *
 * Bridge between the shared TerminalScheduler and the React Query cache.
 *
 * - ONE canonical cache key per resource (e.g. ['market:feed'],
 *   ['market:token', address]) — panels showing the same token share
 *   one entry and never refetch independently.
 * - Initial fetch goes through useQuery; subsequent refreshes are driven
 *   by the scheduler (pause-when-hidden, 429 backoff, concurrency cap 3)
 *   and pushed into the same cache key via queryClient.setQueryData.
 */

import { useCallback, useMemo, useRef } from 'react';
import { useQuery, useQueryClient, type UseQueryResult } from '@tanstack/react-query';
import { useTerminalScheduler } from './useTerminalScheduler';

export interface UseTerminalPollOptions {
  /** Scheduler task key — shared resources must reuse it (e.g. 'market:feed'). */
  taskKey: string;
  /** React Query cache key (canonical, per resource). */
  queryKey: readonly unknown[];
  url: string;
  intervalMs: number;
  enabled?: boolean;
}

async function fetchJson(url: string): Promise<{ status: number; json: unknown }> {
  const res = await fetch(url);
  if (res.status === 429) return { status: 429, json: null };
  if (!res.ok) return { status: res.status, json: null };
  return { status: 200, json: await res.json() };
}

export function useTerminalPoll<T>(opts: UseTerminalPollOptions): UseQueryResult<T> & {
  paused: boolean;
  setPaused: (p: boolean) => void;
  refresh: () => void;
} {
  const { taskKey, queryKey, url, intervalMs, enabled = true } = opts;
  const queryClient = useQueryClient();
  const queryKeyRef = useRef(queryKey);
  queryKeyRef.current = queryKey;

  const queryFn = useCallback(async (): Promise<T> => {
    const { status, json } = await fetchJson(url);
    if (status === 429) throw new Error('Rate limited (429)');
    if (status !== 200) throw new Error(`HTTP ${status}`);
    return json as T;
  }, [url]);

  const query = useQuery<T, Error>({
    queryKey,
    queryFn,
    enabled,
    staleTime: intervalMs,
    refetchOnWindowFocus: false,
    retry: 1,
  });

  // Scheduler-driven refreshes write into the same cache key.
  const fetchFn = useCallback(async (): Promise<number> => {
    const { status, json } = await fetchJson(url);
    if (status === 200) queryClient.setQueryData<T>(queryKeyRef.current, json as T);
    return status === 200 ? 0 : status;
  }, [url, queryClient]);

  const { paused, setPaused } = useTerminalScheduler({
    key: taskKey,
    fetchFn,
    intervalMs,
    enabled,
  });

  // Reuse the useQuery refresh so manual refreshes also update the cache.
  const manualRefresh = useCallback(() => {
    if (paused) return;
    void query.refetch();
  }, [paused, query]);

  return useMemo(
    () => ({ ...query, paused, setPaused, refresh: manualRefresh }),
    [query, paused, setPaused, manualRefresh],
  );
}
