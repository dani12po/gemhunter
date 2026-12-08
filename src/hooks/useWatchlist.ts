/**
 * useWatchlist — localStorage-backed watchlist, max 50 tokens.
 */

import { useState, useCallback } from 'react';
import { z } from 'zod';
import { storageGet, storageSet } from '@/lib/storage';

const WATCHLIST_KEY = 'gem_watchlist_v1';
const MAX_WATCHLIST = 50;

const WatchlistSchema = z.array(z.string());

function loadWatchlist(): string[] {
  return storageGet(WATCHLIST_KEY, WatchlistSchema, []);
}

export function useWatchlist() {
  const [watchlist, setWatchlistState] = useState<string[]>(() => loadWatchlist());

  const addToWatchlist = useCallback(
    (address: string) => {
      if (!address) return;
      setWatchlistState((prev) => {
        if (prev.includes(address)) return prev;
        const next = [address, ...prev].slice(0, MAX_WATCHLIST);
        storageSet(WATCHLIST_KEY, WatchlistSchema, next);
        return next;
      });
    },
    [],
  );

  const removeFromWatchlist = useCallback(
    (address: string) => {
      setWatchlistState((prev) => {
        const next = prev.filter((a) => a !== address);
        storageSet(WATCHLIST_KEY, WatchlistSchema, next);
        return next;
      });
    },
    [],
  );

  const isWatched = useCallback(
    (address: string) => watchlist.includes(address),
    [watchlist],
  );

  const toggleWatchlist = useCallback(
    (address: string) => {
      if (watchlist.includes(address)) {
        removeFromWatchlist(address);
      } else {
        addToWatchlist(address);
      }
    },
    [watchlist, addToWatchlist, removeFromWatchlist],
  );

  return {
    watchlist,
    addToWatchlist,
    removeFromWatchlist,
    isWatched,
    toggleWatchlist,
    maxWatchlist: MAX_WATCHLIST,
  };
}
