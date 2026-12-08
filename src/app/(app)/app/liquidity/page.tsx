'use client';

/**
 * LIQUIDITY PAGE — thin orchestrator (T4).
 * Assembles the feature modules in src/features/liquidity/.
 * Raydium transaction logic is unchanged (lib/dex → raydium.ts).
 */

import React, { Suspense, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Connection } from '@solana/web3.js';
import { useWallet } from '@solana/wallet-adapter-react';
import { Button, Card, PageHeader, TxLink } from '@/components/ui';
import { TradingNetworkBanners, useNetworkGuard } from '@/components/shared/TradingNetworkGuard';
import { TRADE_CONTENT as C } from '@/content/trade';
import { DEFAULT_NETWORK, getRpcEndpoint } from '@/lib/network/defaults';
import { formatAmount } from '@/features/liquidity/utils/math';
import { usePool } from '@/features/liquidity/hooks/usePool';
import { usePositions } from '@/features/liquidity/hooks/usePositions';
import { useLiquidityTx } from '@/features/liquidity/useLiquidityTx';
import { PoolPicker } from '@/features/liquidity/PoolPicker';
import { AddLiquidityForm } from '@/features/liquidity/AddLiquidityForm';
import { RemoveLiquidityForm } from '@/features/liquidity/RemoveLiquidityForm';
import { PositionsList } from '@/features/liquidity/PositionsList';
import { PoolStats } from '@/features/liquidity/PoolStats';
import { SOL_MINT, type NetworkMode, type PageTab, type PoolInfo } from '@/features/liquidity/types';

export default function LiquidityPage() {
  return (
    <Suspense fallback={null}>
      <LiquidityPageInner />
    </Suspense>
  );
}

function LiquidityPageInner() {
  const wallet = useWallet();
  const { publicKey, connected } = wallet;
  const { txDisabled } = useNetworkGuard();
  const searchParams = useSearchParams();

  // Network now follows the APP config (T6). A mismatch banner is shown
  // instead of silently switching RPC to the wallet's network.
  const network: NetworkMode = DEFAULT_NETWORK === 'mainnet-beta' ? 'mainnet' : 'devnet';

  const activeConn = useMemo(
    () => new Connection(getRpcEndpoint(DEFAULT_NETWORK), 'confirmed'),
    [],
  );

  const [activeTab, setActiveTab] = useState<PageTab>('add');
  const [removePercent, setRemovePercent] = useState(100);
  const [amountsResetKey, setAmountsResetKey] = useState(0);
  const [prefillAddLiquidity, setPrefillAddLiquidity] = useState<{
    tokenBMint: string;
    poolId: string;
    poolName: string;
  } | null>(null);

  const tx = useLiquidityTx({
    activeConn,
    network,
    wallet,
    onSuccess: () => setAmountsResetKey((k) => k + 1),
  });

  const poolState = usePool({
    activeConn,
    network,
    publicKey,
    txStatus: tx.txStatus,
  });

  const positions = usePositions({
    activeConn,
    network,
    publicKey,
    connected,
    activeTab,
    pool: poolState.pool,
    tokenA: poolState.tokenA,
    tokenB: poolState.tokenB,
    txStatus: tx.txStatus,
  });

  // ?mint= prefill (from the Create Token success screen)
  useEffect(() => {
    const mint = searchParams.get('mint');
    if (mint && poolState.mintBInput === '') {
      poolState.setMintBInput(mint);
      setActiveTab('add');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- consume once on mount
  }, [searchParams]);

  // Consume prefill when the Add tab becomes active
  useEffect(() => {
    if (activeTab === 'add' && prefillAddLiquidity) {
      poolState.setMintAInput(SOL_MINT);
      poolState.setMintBInput(prefillAddLiquidity.tokenBMint);
      setPrefillAddLiquidity(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- consume-once effect
  }, [activeTab, prefillAddLiquidity]);

  // Sync selectedLpPool (Remove tab) into pool/token state
  useEffect(() => {
    if (positions.selectedLpPool && activeTab === 'remove') {
      const lp = positions.selectedLpPool;
      const p: PoolInfo = {
        exists: true,
        poolId: lp.poolId,
        lpMint: lp.lpMint,
        lpDecimals: lp.lpDecimals,
        feeConfigIndex: 0,
        tradeFeeRate: lp.tradeFeeRate,
        reserveA: lp.reserveA,
        reserveB: lp.reserveB,
        lpSupply: lp.lpSupply,
      };
      poolState.setPool(p);
      poolState.setTokenA({
        mint: lp.mintA,
        symbol: lp.symbolA,
        name: lp.symbolA,
        decimals: lp.decimalsA,
        supply: 0n,
      });
      poolState.setTokenB({
        mint: lp.mintB,
        symbol: lp.symbolB,
        name: lp.symbolB,
        decimals: lp.decimalsB,
        supply: 0n,
      });

      const shareDecimal = parseFloat(lp.sharePercent) / 100;
      positions.setUserPosition({
        lpBalance: lp.lpBalance,
        lpBalanceRaw: lp.lpBalanceRaw,
        sharePercent: lp.sharePercent,
        valueA:
          p.lpSupply > 0n
            ? formatAmount((lp.lpBalanceRaw * p.reserveA) / p.lpSupply, lp.decimalsA)
            : '0',
        valueB:
          p.lpSupply > 0n
            ? formatAmount((lp.lpBalanceRaw * p.reserveB) / p.lpSupply, lp.decimalsB)
            : '0',
      });

      const feeRateDecimal = lp.tradeFeeRate / 1_000_000;
      const earnedA = Number(p.reserveA) * feeRateDecimal * shareDecimal;
      const earnedB = Number(p.reserveB) * feeRateDecimal * shareDecimal;
      positions.setFeeEarned({
        tokenA: (earnedA / Math.pow(10, lp.decimalsA)).toFixed(6),
        tokenB: (earnedB / Math.pow(10, lp.decimalsB)).toFixed(6),
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- sync effect wires hook states
  }, [positions.selectedLpPool, activeTab]);

  const switchTab = (tab: PageTab) => {
    setActiveTab(tab);
    tx.reset();
  };

  return (
    <div className="mx-auto max-w-[880px]">
      <PageHeader
        title={C.liquidityTitle}
        subtitle={C.liquiditySubtitle}
        actions={
          <span
            className={`rounded-md border px-2.5 py-1 text-[11px] font-bold ${
              network === 'mainnet'
                ? 'border-positive/30 bg-positive/10 text-positive'
                : 'border-info/30 bg-info/10 text-info'
            }`}
          >
            {network === 'mainnet' ? 'Mainnet' : 'Devnet'}
          </span>
        }
      />
      <TradingNetworkBanners />

      <div className="relative z-10 mb-4 flex flex-row gap-3">
        <Button
          onClick={() => switchTab('add')}
          variant={activeTab === 'add' ? 'primary' : 'secondary'}
          aria-label="Add liquidity tab"
        >
          {C.liquidityAddTab}
        </Button>
        <Button
          onClick={() => switchTab('remove')}
          variant={activeTab === 'remove' ? 'primary' : 'secondary'}
          aria-label="Remove liquidity tab"
        >
          {C.liquidityRemoveTab}
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-[1fr_300px]">
        <div className="flex flex-col gap-4">
          {activeTab === 'add' ? (
            <AddLiquidityForm
              mintAInput={poolState.mintAInput}
              setMintAInput={poolState.setMintAInput}
              mintBInput={poolState.mintBInput}
              setMintBInput={poolState.setMintBInput}
              tokenA={poolState.tokenA}
              tokenB={poolState.tokenB}
              balanceA={poolState.balanceA}
              balanceB={poolState.balanceB}
              errorA={poolState.errorA}
              errorB={poolState.errorB}
              pool={poolState.pool}
              poolChecking={poolState.poolChecking}
              solPrice={poolState.solPrice}
              publicKey={publicKey ? publicKey.toBase58() : null}
              amountsResetKey={amountsResetKey}
              addDisabled={!connected || tx.isTxLoading || txDisabled}
              addLoading={tx.isTxLoading}
              onAdd={(amountA, amountB) => {
                if (!poolState.tokenA || !poolState.tokenB) return;
                tx.addLiquidity({
                  tokenA: poolState.tokenA,
                  tokenB: poolState.tokenB,
                  amountA,
                  amountB,
                  balanceA: poolState.balanceA,
                  balanceB: poolState.balanceB,
                  pool: poolState.pool,
                  feeConfigIndex: 0,
                });
              }}
            />
          ) : (
            <>
              <PoolPicker
                detectedPools={positions.detectedPools}
                scanningPools={positions.scanningPools}
                connected={connected}
                selectedPoolId={positions.selectedLpPool?.poolId}
                onSelect={positions.setSelectedLpPool}
                onRefresh={() => positions.scan(true)}
                onSwitchToAdd={() => switchTab('add')}
              />
              {positions.selectedLpPool && (
                <RemoveLiquidityForm
                  selectedLpPool={positions.selectedLpPool}
                  removePercent={removePercent}
                  setRemovePercent={setRemovePercent}
                  feeEarned={positions.feeEarned}
                  onRemove={() => {
                    if (!poolState.pool || !positions.userPosition) return;
                    tx.removeLiquidity({
                      pool: poolState.pool,
                      userPosition: positions.userPosition,
                      removePercent,
                      tokenA: poolState.tokenA,
                      tokenB: poolState.tokenB,
                    });
                  }}
                  onSwitchToAdd={() => {
                    const lp = positions.selectedLpPool;
                    if (!lp) return;
                    setPrefillAddLiquidity({
                      tokenBMint: lp.mintB,
                      poolId: lp.poolId,
                      poolName: lp.poolName,
                    });
                    switchTab('add');
                  }}
                />
              )}
            </>
          )}

          {tx.errorMsg && <p className="text-xs text-negative">{tx.errorMsg}</p>}
          {tx.txMsg && <p className="text-xs text-info">{tx.txMsg}</p>}

          {tx.txStatus === 'success' ? (
            <Card className="p-5 text-center">
              <div className="mb-2.5 font-bold text-positive">{C.successText}</div>
              <TxLink signature={tx.txSig} network={DEFAULT_NETWORK}>
                View on Explorer
              </TxLink>
              <Button variant="ghost" className="mt-2 w-full" onClick={tx.reset}>
                Back
              </Button>
            </Card>
          ) : null}
        </div>

        <div className="flex flex-col gap-3.5">
          <PoolStats
            pool={poolState.pool}
            poolChecking={poolState.poolChecking}
            tokenA={poolState.tokenA}
            tokenB={poolState.tokenB}
            userPosition={positions.userPosition}
          />
          <PositionsList
            userPosition={activeTab === 'add' ? positions.userPosition : null}
            tokenA={poolState.tokenA}
            tokenB={poolState.tokenB}
            feeEarned={positions.feeEarned}
            tradeFeeRate={poolState.pool?.tradeFeeRate}
            onRemove={() => switchTab('remove')}
          />
        </div>
      </div>
    </div>
  );
}
