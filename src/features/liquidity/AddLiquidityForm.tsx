'use client';

/**
 * Add Liquidity form (T4): token A/B mint + amount inputs, bidirectional
 * price calculator, pool status, transaction summary, LP-lock banner (GH-S12).
 */

import { useEffect, useState } from 'react';
import Decimal from 'decimal.js';
import { Banner, Button, Input } from '@/components/ui';
import { TRADE_CONTENT as C } from '@/content/trade';
import { toRaw, formatAmount, poolRatio, calcLpReceived } from './utils/math';
import { applySlippage } from './utils/slippage';
import type { PoolInfo, TokenMeta } from './types';

Decimal.set({ precision: 30 });

const EST_NETWORK_FEE_SOL = '0.000005';

export interface AddLiquidityFormProps {
  mintAInput: string;
  setMintAInput: (v: string) => void;
  mintBInput: string;
  setMintBInput: (v: string) => void;
  tokenA: TokenMeta | null;
  tokenB: TokenMeta | null;
  balanceA: string;
  balanceB: string;
  errorA: string;
  errorB: string;
  pool: PoolInfo | null;
  poolChecking: boolean;
  solPrice: number;
  publicKey: string | null;
  /** increments to clear the amount inputs (after a successful add) */
  amountsResetKey?: number;
  addDisabled?: boolean;
  addLoading?: boolean;
  onAdd: (amountA: string, amountB: string) => void;
}

export function AddLiquidityForm(props: AddLiquidityFormProps) {
  const {
    mintAInput,
    setMintAInput,
    mintBInput,
    setMintBInput,
    tokenA,
    tokenB,
    balanceA,
    balanceB,
    errorA,
    errorB,
    pool,
    poolChecking,
    solPrice,
    publicKey,
    amountsResetKey = 0,
    addDisabled = false,
    addLoading = false,
  } = props;

  const [amountA, setAmountA] = useState('');
  const [amountB, setAmountB] = useState('');
  const [targetPriceUsd, setTargetPriceUsd] = useState('');

  useEffect(() => {
    setAmountA('');
    setAmountB('');
  }, [amountsResetKey]);

  // ─── Bidirectional calculator (Decimal.js, from the monolith) ─────────
  const handleAmountAChange = (val: string) => {
    setAmountA(val);
    if (val && !isNaN(parseFloat(val)) && parseFloat(val) > 0) {
      if (targetPriceUsd && parseFloat(targetPriceUsd) > 0) {
        try {
          const sol = new Decimal(val);
          const priceUsd = new Decimal(targetPriceUsd);
          setAmountB(sol.mul(solPrice).div(priceUsd).toFixed(0));
        } catch {
          /* ignore */
        }
      } else if (amountB && parseFloat(amountB) > 0) {
        const price = (parseFloat(val) * solPrice) / parseFloat(amountB);
        setTargetPriceUsd(price.toFixed(10).replace(/\.?0+$/, ''));
      }
    }
  };

  const handleAmountBChange = (val: string) => {
    setAmountB(val);
    if (val && !isNaN(parseFloat(val)) && parseFloat(val) > 0) {
      if (targetPriceUsd && parseFloat(targetPriceUsd) > 0) {
        try {
          const token = new Decimal(val);
          const priceUsd = new Decimal(targetPriceUsd);
          setAmountA(token.mul(priceUsd).div(solPrice).toFixed(9).replace(/\.?0+$/, ''));
        } catch {
          /* ignore */
        }
      } else if (amountA && parseFloat(amountA) > 0) {
        const price = (parseFloat(amountA) * solPrice) / parseFloat(val);
        setTargetPriceUsd(price.toFixed(10).replace(/\.?0+$/, ''));
      }
    }
  };

  const handleTargetPriceChange = (val: string) => {
    const cleanVal = val.replace(',', '.');
    setTargetPriceUsd(cleanVal);
    if (cleanVal && !isNaN(parseFloat(cleanVal)) && parseFloat(cleanVal) > 0) {
      if (amountB && parseFloat(amountB) > 0) {
        try {
          const tokenBAmount = new Decimal(amountB);
          const tokenPriceInSol = new Decimal(cleanVal).div(solPrice);
          setAmountA(tokenBAmount.mul(tokenPriceInSol).toFixed(9).replace(/\.?0+$/, ''));
        } catch {
          /* ignore */
        }
      } else if (amountA && parseFloat(amountA) > 0) {
        try {
          const solAmount = new Decimal(amountA);
          const priceUsd = new Decimal(cleanVal);
          setAmountB(solAmount.mul(solPrice).div(priceUsd).toFixed(0));
        } catch {
          /* ignore */
        }
      }
    }
  };

  const rawA = tokenA ? toRaw(amountA, tokenA.decimals) : 0n;
  const rawB = tokenB ? toRaw(amountB, tokenB.decimals) : 0n;
  const lpRaw =
    pool && pool.exists && rawA > 0n && rawB > 0n ? calcLpReceived(pool, rawA, rawB) : 0n;
  const lpPreview = lpRaw > 0n ? formatAmount(lpRaw, pool!.lpDecimals) : null;
  const ratio =
    pool && pool.exists && tokenA && tokenB
      ? poolRatio(pool, tokenA.decimals, tokenB.decimals)
      : null;
  const minLp = lpRaw > 0n ? formatAmount(applySlippage(lpRaw, 100), pool!.lpDecimals, 6) : null;

  return (
    <div className="flex flex-col gap-4">
      <Banner variant="info">{C.liquidityLockUnavailable}</Banner>

      {/* Token A */}
      <div className="rounded-xl border border-gh-border bg-gh-card p-4">
        <div className="mb-2.5 flex justify-between">
          <span className="text-[11px] uppercase tracking-[.06em] text-gh-muted">
            {C.liquidityTokenALabel} (Base)
          </span>
          {tokenA && publicKey && (
            <span className="text-[11px] text-positive">Balance: {balanceA}</span>
          )}
        </div>
        <Input
          value={mintAInput}
          onChange={(e) => setMintAInput(e.target.value)}
          placeholder="Mint address Token A (default: SOL)"
          className="mb-3 font-mono text-xs"
          invalid={!!errorA}
        />
        {errorA && <p className="mb-2 text-xs text-negative">{errorA}</p>}
        {tokenA && (
          <div className="relative">
            <Input
              value={amountA}
              onChange={(e) => handleAmountAChange(e.target.value)}
              placeholder="0.00"
              inputMode="decimal"
              className="pr-14 font-mono text-lg"
            />
            <button
              type="button"
              onClick={() => setAmountA(balanceA !== '—' ? balanceA : '')}
              className="absolute right-3 top-1/2 -translate-y-1/2 border-none bg-transparent text-[11px] font-bold text-accent"
            >
              MAX
            </button>
          </div>
        )}
      </div>

      {/* Token B */}
      <div className="rounded-xl border border-gh-border bg-gh-card p-4">
        <div className="mb-2.5 flex justify-between">
          <span className="text-[11px] uppercase tracking-[.06em] text-gh-muted">
            {C.liquidityTokenBLabel} (Quote)
          </span>
          {tokenB && publicKey && (
            <span className="text-[11px] text-positive">Balance: {balanceB}</span>
          )}
        </div>
        <Input
          value={mintBInput}
          onChange={(e) => setMintBInput(e.target.value)}
          placeholder="Paste mint address / CA token…"
          className="mb-3 font-mono text-xs"
          invalid={!!errorB}
        />
        {errorB && <p className="mb-2 text-xs text-negative">{errorB}</p>}
        {tokenB && (
          <div className="flex flex-col gap-3">
            <div className="relative">
              <Input
                value={amountB}
                onChange={(e) => handleAmountBChange(e.target.value)}
                placeholder="0.00"
                inputMode="decimal"
                className="pr-14 font-mono text-lg"
              />
              <button
                type="button"
                onClick={() => setAmountB(balanceB !== '—' ? balanceB : '')}
                className="absolute right-3 top-1/2 -translate-y-1/2 border-none bg-transparent text-[11px] font-bold text-accent"
              >
                MAX
              </button>
            </div>
            <div>
              <span className="mb-1.5 block text-[11px] uppercase tracking-[.06em] text-accent">
                Target Price (USD)
              </span>
              <Input
                value={targetPriceUsd}
                onChange={(e) => handleTargetPriceChange(e.target.value)}
                placeholder="0.00"
                inputMode="decimal"
                className="font-mono text-lg"
              />
            </div>
          </div>
        )}
      </div>

      {/* Pool status + transaction summary */}
      {tokenA && tokenB && (
        <div className="rounded-xl border border-gh-border bg-gh-card p-4 text-xs">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-gh-muted">
              {poolChecking
                ? C.liquidityCheckingPool
                : pool && pool.exists
                  ? C.liquidityPoolExists
                  : C.liquidityNewPool}
            </span>
            {ratio && <span className="font-mono text-gh-text">1 {tokenA.symbol} = {ratio} {tokenB.symbol}</span>}
          </div>
          {(amountA || amountB) && (
            <div className="flex flex-col gap-1 rounded-lg border border-gh-border bg-gh-bg p-3">
              <span className="mb-1 text-[11px] font-bold uppercase text-gh-muted">
                {C.liquidityTxSummaryTitle}
              </span>
              <div className="flex justify-between">
                <span className="text-gh-muted">{C.liquidityYouAdd}</span>
                <span className="font-mono">
                  {amountA || '0'} {tokenA.symbol} + {amountB || '0'}{' '}
                  {tokenB.symbol}
                </span>
              </div>
              {lpPreview && (
                <div className="flex justify-between">
                  <span className="text-gh-muted">{C.liquidityLpPreview}</span>
                  <span className="font-mono text-positive">≈ {lpPreview} LP</span>
                </div>
              )}
              {minLp && (
                <div className="flex justify-between">
                  <span className="text-gh-muted">{C.liquidityMinReceive}</span>
                  <span className="font-mono">{minLp} LP</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-gh-muted">{C.liquidityEstNetworkFee}</span>
                <span className="font-mono">≈ {EST_NETWORK_FEE_SOL} SOL</span>
              </div>
            </div>
          )}
        </div>
      )}

      <Button
        variant="primary"
        size="lg"
        onClick={() => props.onAdd(amountA, amountB)}
        disabled={addDisabled}
        loading={addLoading}
        aria-label={C.liquidityAddButtonLabel}
      >
        {C.liquidityAddButtonLabel}
      </Button>
    </div>
  );
}
