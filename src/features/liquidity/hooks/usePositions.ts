'use client';

/**
 * LP positions: wallet pool scan, selected pool, and the user's position +
 * estimated fee earnings (T4). Logic preserved from the monolith.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { Connection, PublicKey } from '@solana/web3.js';
import { DEX_ADAPTERS } from '@/lib/dex';
import { formatAmount } from '../utils/math';
import { scanWalletLpPools } from '../scanWalletLpPools';
import type {
  DetectedLpPool,
  NetworkMode,
  PoolInfo,
  TokenMeta,
  UserPoolPosition,
} from '../types';

export interface UsePositionsParams {
  activeConn: Connection;
  network: NetworkMode;
  publicKey: PublicKey | null;
  connected: boolean;
  activeTab: 'add' | 'remove';
  pool: PoolInfo | null;
  tokenA: TokenMeta | null;
  tokenB: TokenMeta | null;
  txStatus: string;
}

export function usePositions({
  activeConn,
  network,
  publicKey,
  connected,
  activeTab,
  pool,
  tokenA,
  tokenB,
  txStatus,
}: UsePositionsParams) {
  const [detectedPools, setDetectedPools] = useState<DetectedLpPool[]>([]);
  const [scanningPools, setScanningPools] = useState(false);
  const [selectedLpPool, setSelectedLpPool] = useState<DetectedLpPool | null>(null);
  const [userPosition, setUserPosition] = useState<UserPoolPosition | null>(null);
  const [feeEarned, setFeeEarned] = useState<{ tokenA: string; tokenB: string } | null>(null);
  const timerPos = useRef<ReturnType<typeof setTimeout>>();

  const scan = useCallback(
    async (selectFirst = true) => {
      if (!publicKey || !connected) return;
      setScanningPools(true);
      if (selectFirst) setSelectedLpPool(null);
      try {
        const pools = await scanWalletLpPools(activeConn, publicKey, network);
        setDetectedPools(pools);
        if (pools.length > 0) setSelectedLpPool(pools[0]);
        else if (selectFirst) setSelectedLpPool(null);
      } finally {
        setScanningPools(false);
      }
    },
    [activeConn, connected, network, publicKey],
  );

  // Auto-scan when entering the Remove tab
  useEffect(() => {
    if (activeTab === 'remove' && publicKey && connected) {
      scan(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- scan is stable; run on tab entry
  }, [activeTab, publicKey, connected]);

  // User LP position (Add tab) — adapter.fetchPosition, debounced 600ms
  useEffect(() => {
    clearTimeout(timerPos.current);
    if (!publicKey || !pool || activeTab === 'remove') {
      return;
    }

    timerPos.current = setTimeout(() => {
      const adapter = DEX_ADAPTERS.raydium;
      if (!adapter || !adapter.fetchPosition) {
        setUserPosition(null);
        return;
      }

      adapter
        .fetchPosition(activeConn, publicKey, pool as any)
        .then((pos) => {
          if (!pos) {
            setUserPosition(null);
            return;
          }

          const formattedPos = { ...pos };
          if (tokenA && tokenB && pool.lpDecimals) {
            formattedPos.lpBalance = formatAmount(pos.lpBalanceRaw, pool.lpDecimals);
            formattedPos.valueA = formatAmount(BigInt(pos.valueA), tokenA.decimals);
            formattedPos.valueB = formatAmount(BigInt(pos.valueB), tokenB.decimals);
          }

          setUserPosition(formattedPos);

          if (pool && tokenA && tokenB) {
            const feeRateDecimal = pool.tradeFeeRate / 1_000_000;
            const shareDecimal = parseFloat(formattedPos.sharePercent) / 100;
            const earnedA = Number(pool.reserveA) * feeRateDecimal * shareDecimal;
            const earnedB = Number(pool.reserveB) * feeRateDecimal * shareDecimal;
            setFeeEarned({
              tokenA: (earnedA / Math.pow(10, tokenA.decimals)).toFixed(6),
              tokenB: (earnedB / Math.pow(10, tokenB.decimals)).toFixed(6),
            });
          } else {
            setFeeEarned(null);
          }
        })
        .catch(() => {
          setUserPosition(null);
          setFeeEarned(null);
        });
    }, 600);
  }, [publicKey, pool, activeTab, txStatus, activeConn, tokenA, tokenB]);

  return {
    detectedPools,
    scanningPools,
    selectedLpPool,
    setSelectedLpPool,
    userPosition,
    setUserPosition,
    feeEarned,
    setFeeEarned,
    scan,
  };
}
