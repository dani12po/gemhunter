'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { useWallet } from '@solana/wallet-adapter-react';
import type { AiPlan } from '@/lib/ai/types';

export interface EntitlementState {
  plan:     AiPlan;
  isActive: boolean;
  expiryTs: number;
  loading:  boolean;
  error:    string | null;
}

const REFETCH_INTERVAL_MS = 5 * 60 * 1000; // 5 minutes

const FREE_STATE: EntitlementState = {
  plan:     'free',
  isActive: true,
  expiryTs: 0,
  loading:  false,
  error:    null,
};

export function useEntitlement(): EntitlementState {
  const { publicKey } = useWallet();
  const [state, setState] = useState<EntitlementState>(FREE_STATE);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const fetchEntitlement = useCallback(async (walletAddress: string): Promise<void> => {
    // Cancel any in-flight request
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setState(prev => ({ ...prev, loading: true, error: null }));

    try {
      const res = await fetch(
        `/api/subscription/verify?wallet=${encodeURIComponent(walletAddress)}`,
        { signal: controller.signal },
      );

      if (!res.ok) throw new Error(`HTTP ${res.status}`);

      const data = (await res.json()) as { plan: AiPlan; isActive: boolean; expiryTs: number };
      setState({
        plan:     data.plan,
        isActive: data.isActive,
        expiryTs: data.expiryTs,
        loading:  false,
        error:    null,
      });
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        // Request cancelled — do not update state
        return;
      }
      setState({
        plan:     'free',
        isActive: true,
        expiryTs: 0,
        loading:  false,
        error:    err instanceof Error ? err.message : 'Verification failed',
      });
    }
  }, []);

  useEffect(() => {
    // Clear existing interval
    if (intervalRef.current) clearInterval(intervalRef.current);

    if (!publicKey) {
      abortRef.current?.abort();
      setState(FREE_STATE);
      return;
    }

    const walletAddress = publicKey.toBase58();
    void fetchEntitlement(walletAddress);

    intervalRef.current = setInterval(() => {
      void fetchEntitlement(walletAddress);
    }, REFETCH_INTERVAL_MS);

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
      abortRef.current?.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [publicKey?.toBase58()]);

  return state;
}
