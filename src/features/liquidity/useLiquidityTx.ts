'use client';

/**
 * Liquidity transaction state machine + actions (T4).
 * Raydium calls go through `lib/dex` (unchanged); errors are mapped via
 * `mapSolanaError` (replacing the inline Indonesian handler + alert-free).
 */

import { useCallback, useState } from 'react';
import { Connection } from '@solana/web3.js';
import type { WalletContextState } from '@solana/wallet-adapter-react';
import { toast } from 'sonner';
import {
  executeCreatePool,
  executeAddLiquidity,
  executeRemoveLiquidity,
} from '@/lib/dex';
import { mapSolanaError } from '@/lib/errors/solana';
import { TRADE_CONTENT as C } from '@/content/trade';
import { toRaw, formatAmount } from './utils/math';
import type { NetworkMode, PoolInfo, TokenMeta, UserPoolPosition } from './types';

export interface AddActionParams {
  tokenA: TokenMeta;
  tokenB: TokenMeta;
  amountA: string;
  amountB: string;
  balanceA: string;
  balanceB: string;
  pool: PoolInfo | null;
  feeConfigIndex: number;
}

export interface RemoveActionParams {
  pool: PoolInfo;
  userPosition: UserPoolPosition;
  removePercent: number;
  tokenA: TokenMeta | null;
  tokenB: TokenMeta | null;
}

export interface UseLiquidityTxParams {
  activeConn: Connection;
  network: NetworkMode;
  wallet: WalletContextState;
  onSuccess?: () => void;
}

export function useLiquidityTx({ activeConn, network, wallet, onSuccess }: UseLiquidityTxParams) {
  const [txStatus, setTxStatus] = useState<
    'idle' | 'building' | 'signing' | 'confirming' | 'success' | 'error'
  >('idle');
  const [txMsg, setTxMsg] = useState('');
  const [txSig, setTxSig] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const reset = useCallback(() => {
    setTxStatus('idle');
    setTxSig('');
    setErrorMsg('');
    setTxMsg('');
  }, []);

  const handleTxError = useCallback((err: unknown) => {
    console.error('[Liquidity Error]', err);
    setErrorMsg(mapSolanaError(err));
    setTxStatus('error');
    setTxMsg('');
  }, []);

  const addLiquidity = useCallback(
    async (params: AddActionParams) => {
      const { publicKey, signTransaction, sendTransaction, connected } = wallet;
      if (!connected || !publicKey || !signTransaction) {
        setErrorMsg(C.walletNotConnected);
        return;
      }
      const { tokenA, tokenB, amountA, amountB, balanceA, balanceB, pool, feeConfigIndex } =
        params;

      const valA = parseFloat(amountA);
      const valB = parseFloat(amountB);
      if (!amountA || isNaN(valA) || valA <= 0) {
        setErrorMsg(`Enter a ${tokenA.symbol} amount.`);
        return;
      }
      if (!amountB || isNaN(valB) || valB <= 0) {
        setErrorMsg(`Enter a ${tokenB.symbol} amount.`);
        return;
      }
      const balA = parseFloat(balanceA.replace('—', '0'));
      const balB = parseFloat(balanceB.replace('—', '0'));
      if (valA > balA) {
        setErrorMsg(`Insufficient ${tokenA.symbol} balance (you have ${balanceA}).`);
        return;
      }
      if (valB > balB) {
        setErrorMsg(`Insufficient ${tokenB.symbol} balance (you have ${balanceB}).`);
        return;
      }
      if (tokenB.supply && tokenB.supply > 0n) {
        const rawB = toRaw(amountB, tokenB.decimals);
        if (rawB > tokenB.supply) {
          setErrorMsg(
            `${tokenB.symbol} amount exceeds total supply (${formatAmount(tokenB.supply, tokenB.decimals)}).`,
          );
          return;
        }
      }

      setErrorMsg('');
      setTxStatus('building');
      setTxSig('');

      try {
        const config = {
          connection: activeConn,
          publicKey,
          sendTransaction,
          signTransaction,
          tokenAMint: tokenA.mint,
          tokenBMint: tokenB.mint,
          tokenADecimals: tokenA.decimals,
          tokenBDecimals: tokenB.decimals,
          amountA,
          amountB,
          feeTierIndex: feeConfigIndex,
          network,
        };

        let result;
        if (pool && pool.exists) {
          setTxMsg('Adding liquidity on Raydium…');
          result = await executeAddLiquidity('raydium', { ...config, poolId: pool.poolId });
        } else {
          setTxMsg('Creating a new Raydium pool…');
          result = await executeCreatePool('raydium', config);
        }

        setTxSig(result.signature);
        setTxStatus('success');
        setTxMsg('');
        toast.success(C.liquidityAddSuccess);
        onSuccess?.();
      } catch (err) {
        handleTxError(err);
      }
    },
    [wallet, activeConn, network, handleTxError, onSuccess],
  );

  const removeLiquidity = useCallback(
    async (params: RemoveActionParams) => {
      const { publicKey, signTransaction, sendTransaction, connected } = wallet;
      if (!connected || !publicKey || !signTransaction) {
        setErrorMsg(C.walletNotConnected);
        return;
      }
      const { pool, userPosition, removePercent, tokenA, tokenB } = params;
      if (!pool || !pool.exists) {
        setErrorMsg('Pool not found.');
        return;
      }
      if (!userPosition) {
        setErrorMsg('You have no LP tokens for this pool.');
        return;
      }

      const lpToBurn = (userPosition.lpBalanceRaw * BigInt(Math.trunc(removePercent))) / 100n;
      if (lpToBurn <= 0n) {
        setErrorMsg('Invalid LP token amount.');
        return;
      }

      setErrorMsg('');
      setTxStatus('building');
      setTxSig('');

      try {
        setTxMsg('Removing liquidity from Raydium…');
        const config = {
          connection: activeConn,
          publicKey,
          sendTransaction,
          signTransaction,
          tokenAMint: tokenA?.mint || '',
          tokenBMint: tokenB?.mint || '',
          tokenADecimals: tokenA?.decimals || 9,
          tokenBDecimals: tokenB?.decimals || 9,
          amountA: '0',
          amountB: '0',
          feeTierIndex: pool.feeConfigIndex || 0,
          network,
          poolId: pool.poolId || '',
          lpAmount: lpToBurn.toString(),
        };

        const result = await executeRemoveLiquidity('raydium', config);
        setTxSig(result.signature);
        setTxStatus('success');
        setTxMsg('');
        toast.success(C.liquidityRemoveSuccess);
        onSuccess?.();
      } catch (err) {
        handleTxError(err);
        toast.error(C.liquidityRemoveFailed);
      }
    },
    [wallet, activeConn, network, handleTxError, onSuccess],
  );

  const isTxLoading = ['building', 'signing', 'confirming'].includes(txStatus);

  return {
    txStatus,
    txMsg,
    txSig,
    errorMsg,
    isTxLoading,
    reset,
    addLiquidity,
    removeLiquidity,
  };
}
