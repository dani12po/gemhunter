'use client';

/**
 * useSwapQuote — React Query wrapper around fetchSwapQuote.
 *
 * - Debounces user input by 400 ms before querying
 * - Auto-refreshes every 15 s while a quote exists
 * - Exposes a countdown (seconds until next refresh)
 */

import { useEffect, useState } from 'react';
import { useQuery, type UseQueryResult } from '@tanstack/react-query';
import {
  fetchSwapQuote,
  type SwapQuote,
  type SwapQuoteParams,
} from '@/lib/swap/quote';

export const QUOTE_REFRESH_MS = 15_000;
const DEBOUNCE_MS = 400;

/** Debounce hook (internal, 400 ms). */
export function useDebouncedValue<T>(value: T, delay = DEBOUNCE_MS): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(id);
  }, [value, delay]);
  return debounced;
}

export interface UseSwapQuoteResult {
  quote: SwapQuote | undefined;
  isLoading: boolean;
  isFetching: boolean;
  error: string | null;
  countdown: number;
  refetch: () => void;
}

/** Seconds remaining until the next 15 s auto-refresh. */
export function quoteCountdown(dataUpdatedAt: number): number {
  const remaining = Math.ceil((dataUpdatedAt + QUOTE_REFRESH_MS - Date.now()) / 1000);
  return Math.max(0, Math.min(15, remaining));
}

export function useSwapQuote(
  params: SwapQuoteParams,
  enabled: boolean,
): UseSwapQuoteResult {
  const debouncedAmount = useDebouncedValue(params.rawAmount);

  const queryKey = [
    'swap-quote',
    params.inputMint,
    params.outputMint,
    debouncedAmount,
    params.slippageBps ?? 0,
  ];

  const query: UseQueryResult<SwapQuote, Error> = useQuery({
    queryKey,
    queryFn: () =>
      fetchSwapQuote({
        inputMint: params.inputMint,
        outputMint: params.outputMint,
        rawAmount: debouncedAmount,
        slippageBps: params.slippageBps,
      }),
    enabled: enabled && debouncedAmount !== '',
    refetchInterval: QUOTE_REFRESH_MS,
    staleTime: QUOTE_REFRESH_MS,
    retry: 1,
  });

  const [countdown, setCountdown] = useState(QUOTE_REFRESH_MS / 1000);
  useEffect(() => {
    if (!query.data) return;
    setCountdown(quoteCountdown(query.dataUpdatedAt));
    const id = setInterval(() => setCountdown(quoteCountdown(query.dataUpdatedAt)), 1000);
    return () => clearInterval(id);
  }, [query.data, query.dataUpdatedAt]);

  return {
    quote: query.data,
    isLoading: query.isLoading,
    isFetching: query.isFetching,
    error: query.error ? query.error.message : null,
    countdown,
    refetch: () => void query.refetch(),
  };
}
