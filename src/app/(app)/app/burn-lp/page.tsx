'use client';

/**
 * BURN LP page (T5) — thin orchestrator over src/features/burn-lp.
 * - Raw amounts via BigInt string parsing (no Math.floor(x * 10**d))
 * - Typed-confirmation dialog ("BURN") with BURN_WARNINGS
 * - Mint-authority guard preserved; real LP decimals from the mint account
 */

import { useEffect, useState } from 'react';
import { useConnection, useWallet } from '@solana/wallet-adapter-react';
import { PublicKey, Transaction } from '@solana/web3.js';
import {
  TOKEN_PROGRAM_ID,
  getAssociatedTokenAddress,
  ASSOCIATED_TOKEN_PROGRAM_ID,
  createCloseAccountInstruction,
  createBurnInstruction,
} from '@solana/spl-token';
import { toast } from 'sonner';
import { Banner, PageHeader } from '@/components/ui';
import { TradingNetworkBanners, useNetworkGuard } from '@/components/shared/TradingNetworkGuard';
import { mapSolanaError } from '@/lib/errors/solana';
import { logActivity } from '@/lib/activity';
import { parseAmountToBigInt, formatRawAmount, rawPercent } from '@/lib/token/parseAmount';
import { TRADE_CONTENT as C } from '@/content/trade';
import { scanLpPositions } from '@/features/burn-lp/scanLpPositions';
import { BurnConfirmDialog } from '@/features/burn-lp/BurnConfirmDialog';
import { PositionsPanel } from '@/features/burn-lp/PositionsPanel';
import { BurnConfigPanel } from '@/features/burn-lp/BurnConfigPanel';
import type { BurnResult, LiquidityPosition } from '@/features/burn-lp/types';

export default function BurnLiquidityPage() {
  const { connection } = useConnection();
  const { publicKey, sendTransaction, connected } = useWallet();
  const { txDisabled } = useNetworkGuard();

  const [isLoading, setIsLoading] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [positions, setPositions] = useState<LiquidityPosition[]>([]);
  const [selectedPosition, setSelectedPosition] = useState<LiquidityPosition | null>(null);
  const [burnPercentage, setBurnPercentage] = useState(100);
  const [burnResult, setBurnResult] = useState<BurnResult | null>(null);
  const [statusMsg, setStatusMsg] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmText, setConfirmText] = useState('');

  useEffect(() => {
    setBurnResult(null);
  }, [selectedPosition]);

  const handleScan = async () => {
    if (!publicKey || !connected) {
      toast.error(C.burnLpScanRequired);
      return;
    }
    setIsScanning(true);
    setStatusMsg('Scanning for liquidity positions…');
    setPositions([]);
    try {
      const found = await scanLpPositions(connection, publicKey);
      setPositions(found);
      setSelectedPosition(found[0] ?? null);
      setBurnPercentage(100);
      setConfirmText('');
      setStatusMsg(
        found.length > 0 ? `Found ${found.length} LP position(s)` : 'No LP positions found',
      );
    } catch (err) {
      console.error('Error scanning positions:', err);
      setStatusMsg(mapSolanaError(err));
    } finally {
      setIsScanning(false);
    }
  };

  // Burn amount in raw units — pure BigInt, no float (T5)
  const burnRaw =
    selectedPosition !== null ? rawPercent(selectedPosition.lpBalanceRaw, burnPercentage) : 0n;
  const burnAmountDisplay =
    selectedPosition !== null ? formatRawAmount(burnRaw, selectedPosition.lpDecimals) : '0';

  const executeBurnLiquidity = async () => {
    if (!selectedPosition || !publicKey || !connected) {
      toast.error(C.burnLpSelectValid);
      return;
    }
    if (burnRaw <= 0n) {
      toast.error(C.burnLpAmountInvalid);
      return;
    }

    setIsLoading(true);
    setStatusMsg(C.burnLpProcessing);

    try {
      const lpMint = new PublicKey(selectedPosition.lpTokenMint);
      const userLPAccount = await getAssociatedTokenAddress(
        lpMint,
        publicKey,
        false,
        TOKEN_PROGRAM_ID,
        ASSOCIATED_TOKEN_PROGRAM_ID,
      );

      // Re-parse the exact displayed amount — full precision (T5)
      const burnRawAmount = parseAmountToBigInt(burnAmountDisplay, selectedPosition.lpDecimals);

      const transaction = new Transaction();
      transaction.add(
        createBurnInstruction(userLPAccount, lpMint, publicKey, burnRawAmount, [], TOKEN_PROGRAM_ID),
      );

      if (burnPercentage === 100) {
        transaction.add(
          createCloseAccountInstruction(userLPAccount, publicKey, publicKey, [], TOKEN_PROGRAM_ID),
        );
      }

      const { blockhash, lastValidBlockHeight } = await connection.getLatestBlockhash();
      transaction.recentBlockhash = blockhash;
      transaction.feePayer = publicKey;

      setStatusMsg(C.burnLpSignatureWait);
      const signature = await sendTransaction(transaction, connection);

      setStatusMsg(C.burnLpConfirmWait);
      await connection.confirmTransaction(
        { signature, blockhash, lastValidBlockHeight },
        'confirmed',
      );

      setBurnResult({ success: true, txSignature: signature, message: C.burnLpSuccess });
      // Local activity log — signature only (no position details)
      logActivity('burn-lp', signature, 'LP burn');
      setStatusMsg('');
      toast.success(C.burnLpSuccess);
      setConfirmOpen(false);
      setConfirmText('');
      setTimeout(() => handleScan(), 2000);
    } catch (err) {
      const friendly = mapSolanaError(err);
      setBurnResult({ success: false, message: friendly });
      setStatusMsg('');
      toast.error(friendly);
    } finally {
      setIsLoading(false);
    }
  };

  const canBurn =
    !!selectedPosition &&
    burnRaw > 0n &&
    connected &&
    !isLoading &&
    !txDisabled &&
    confirmText.trim() === C.burnLpConfirmWord;

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader title={C.burnLpTitle} subtitle={C.burnLpSubtitle} />
      <TradingNetworkBanners />

      <Banner variant="error" className="mb-4">
        <strong>Irreversible action.</strong> {C.burnLpWarning}
      </Banner>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <PositionsPanel
          connected={connected}
          isScanning={isScanning}
          positions={positions}
          selectedMint={selectedPosition?.lpTokenMint ?? null}
          statusMsg={statusMsg}
          onSelect={(pos) => {
            setSelectedPosition(pos);
            setBurnPercentage(100);
            setBurnResult(null);
            setConfirmText('');
          }}
          onScan={handleScan}
        />

        <BurnConfigPanel
          selectedPosition={selectedPosition}
          burnPercentage={burnPercentage}
          setBurnPercentage={setBurnPercentage}
          burnAmountDisplay={burnAmountDisplay}
          burnResult={burnResult}
          burnRaw={burnRaw}
          isLoading={isLoading}
          statusMsg={statusMsg}
          connected={connected}
          txDisabled={txDisabled}
          onOpenConfirm={() => {
            setConfirmText('');
            setConfirmOpen(true);
          }}
        />
      </div>

      <BurnConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        burnAmountDisplay={burnAmountDisplay}
        burnPercentage={burnPercentage}
        confirmText={confirmText}
        setConfirmText={setConfirmText}
        canBurn={canBurn}
        isLoading={isLoading}
        onConfirm={executeBurnLiquidity}
      />
    </div>
  );
}
