'use client';

/**
 * useTokenBalances — wallet token balances via a single batched fetch.
 *
 * Wraps fetchTokenBalances (1 RPC call per SPL program + 1 getBalance — GH-F12)
 * in React Query, refreshing every 30 s.
 */

import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useConnection, useWallet } from '@solana/wallet-adapter-react';
import {
  fetchTokenBalances,
  rawBalanceFor,
  type TokenBalancesResult,
} from '@/lib/swap/balances';
import { formatTokenAmount, SOL_MINT } from '@/lib/swap/tokens';

const REFRESH_MS = 30_000;

export interface UseTokenBalancesResult {
  /** Result is null when the wallet is disconnected or still loading */
  data: TokenBalancesResult | null;
  isLoading: boolean;
  refetch: () => void;
  /** Formatted balance for a mint, or '—' when unknown */
  formatted: (mint: string, decimals: number) => string;
  /** Raw balance (bigint) for a mint, or null when unknown */
  raw: (mint: string) => bigint | null;
}

export function useTokenBalances(): UseTokenBalancesResult {
  const { connection } = useConnection();
  const { publicKey } = useWallet();

  const query = useQuery({
    queryKey: ['token-balances', publicKey?.toBase58() ?? null],
    queryFn: () => fetchTokenBalances(connection, publicKey!),
    enabled: publicKey !== null,
    refetchInterval: REFRESH_MS,
    staleTime: REFRESH_MS,
    retry: 1,
  });

  return useMemo(
    () => ({
      data: query.data ?? null,
      isLoading: query.isLoading,
      refetch: () => void query.refetch(),
      formatted: (mint: string, decimals: number) => {
        const raw = rawBalanceFor(query.data ?? null, mint);
        if (raw === null) return publicKey && !query.isLoading ? '0' : '—';
        return formatTokenAmount(raw.toString(), mint === SOL_MINT ? 9 : decimals);
      },
      raw: (mint: string) => rawBalanceFor(query.data ?? null, mint),
    }),
    [query, publicKey],
  );
}
