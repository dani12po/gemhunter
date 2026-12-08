'use client';

/**
 * BURN LP (T5): permanently burn Raydium CPMM LP tokens.
 * - Raw amounts via BigInt string parsing (no Math.floor(x * 10**d))
 * - Typed-confirmation dialog ("BURN") with BURN_WARNINGS
 * - Mint-authority guard preserved: only Raydium CPMM LP mints are listed
 * - Real LP decimals from the mint account (never hardcoded)
 */

import { useEffect, useState } from 'react';
import { useConnection, useWallet } from '@solana/wallet-adapter-react';
import { PublicKey, Transaction } from '@solana/web3.js';
import {
  TOKEN_PROGRAM_ID,
  getAssociatedTokenAddress,
  ASSOCIATED_TOKEN_PROGRAM_ID,
  createCloseAccountInstruction,
  getMint,
  createBurnInstruction,
} from '@solana/spl-token';
import { toast } from 'sonner';
import {
  Banner,
  Button,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogBody,
  DialogFooter,
  Input,
  Label,
  PageHeader,
  TxLink,
} from '@/components/ui';
import { TradingNetworkBanners, useNetworkGuard } from '@/components/shared/TradingNetworkGuard';
import { mapSolanaError } from '@/lib/errors/solana';
import {
  parseAmountToBigInt,
  formatRawAmount,
  rawPercent,
} from '@/lib/token/parseAmount';
import { DEFAULT_NETWORK } from '@/lib/network/defaults';
import { BURN_WARNINGS, TRADE_CONTENT as C } from '@/content/trade';

// Known Raydium CPMM program IDs — a token is an LP token only if its
// mintAuthority equals one of these addresses. Guard (T5) — never remove.
const RAYDIUM_CPMM_MAINNET = 'CPMMoo8L3F4NbTegBCKVNunggL7H1ZpdTHKxQB5qKP1C';
const RAYDIUM_CPMM_DEVNET = 'CPMDWBwJDtYax9qW7AyRuVC19Cc4L4Vcy4n2BHAbHkCW';

interface LiquidityPosition {
  poolAddress: string;
  dex: string;
  lpTokenMint: string;
  lpBalance: string; // UI amount
  lpBalanceRaw: bigint; // raw base units
  lpDecimals: number;
  valueUSD: number;
}

interface BurnResult {
  success: boolean;
  txSignature?: string;
  message: string;
}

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

  // Confirmation dialog (typed "BURN")
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmText, setConfirmText] = useState('');

  useEffect(() => {
    if (selectedPosition) {
      setBurnResult(null);
    }
  }, [selectedPosition]);

  /**
   * Returns true only when the token's mintAuthority is one of the known
   * Raydium CPMM program addresses. Never returns true for arbitrary tokens.
   */
  const isLPToken = async (
    mintInfo: Awaited<ReturnType<typeof getMint>>,
  ): Promise<boolean> => {
    const authority = mintInfo.mintAuthority?.toString();
    if (!authority) return false;
    return authority === RAYDIUM_CPMM_MAINNET || authority === RAYDIUM_CPMM_DEVNET;
  };

  const scanLiquidityPositions = async () => {
    if (!publicKey || !connected) {
      toast.error(C.burnLpScanRequired);
      return;
    }

    setIsScanning(true);
    setStatusMsg('Scanning for liquidity positions…');
    setPositions([]);

    try {
      const tokenAccounts = await connection.getParsedTokenAccountsByOwner(publicKey, {
        programId: TOKEN_PROGRAM_ID,
      });

      const lpPositions: LiquidityPosition[] = [];

      for (const account of tokenAccounts.value) {
        const parsedInfo = account.account.data.parsed.info;
        const tokenMint = new PublicKey(parsedInfo.mint);
        const rawAmount = BigInt(parsedInfo.tokenAmount.amount);
        const uiAmount = parsedInfo.tokenAmount.uiAmount;

        if (!uiAmount || uiAmount <= 0) continue;

        try {
          const mintInfo = await getMint(connection, tokenMint);
          if (await isLPToken(mintInfo)) {
            lpPositions.push({
              poolAddress: tokenMint.toString(),
              dex: 'Raydium',
              lpTokenMint: tokenMint.toString(),
              lpBalance: formatRawAmount(rawAmount, mintInfo.decimals),
              lpBalanceRaw: rawAmount,
              lpDecimals: mintInfo.decimals,
              valueUSD: uiAmount * 0.1,
            });
          }
        } catch (err) {
          console.error('Error checking token:', tokenMint.toString(), err);
        }
      }

      setPositions(lpPositions);
      setSelectedLpPosition(lpPositions[0] ?? null);
      setStatusMsg(
        lpPositions.length > 0
          ? `Found ${lpPositions.length} LP position(s)`
          : 'No LP positions found',
      );
    } catch (err) {
      console.error('Error scanning positions:', err);
      setStatusMsg(mapSolanaError(err));
    } finally {
      setIsScanning(false);
    }
  };

  const setSelectedLpPosition = (position: LiquidityPosition | null) => {
    setSelectedPosition(position);
    setBurnPercentage(100);
    setBurnResult(null);
    setConfirmText('');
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
      const burnRawAmount = parseAmountToBigInt(
        burnAmountDisplay,
        selectedPosition.lpDecimals,
      );

      const transaction = new Transaction();
      transaction.add(
        createBurnInstruction(
          userLPAccount,
          lpMint,
          publicKey,
          burnRawAmount,
          [],
          TOKEN_PROGRAM_ID,
        ),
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

      setBurnResult({
        success: true,
        txSignature: signature,
        message: C.burnLpSuccess,
      });
      setStatusMsg('');
      toast.success(C.burnLpSuccess);
      setConfirmOpen(false);
      setConfirmText('');
      setTimeout(() => scanLiquidityPositions(), 2000);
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
        {/* Left — positions */}
        <div className="rounded-xl border border-gh-border-subtle bg-gh-card p-5">
          <div className="mb-4 flex items-start justify-between">
            <h2 className="m-0 text-sm font-bold text-accent">LP Positions</h2>
            <Button
              onClick={scanLiquidityPositions}
              disabled={isScanning || !connected}
              size="sm"
              variant="secondary"
              aria-label="Scan liquidity positions"
            >
              {isScanning ? C.burnLpScanning : C.burnLpScanButton}
            </Button>
          </div>

          {!connected && (
            <div className="py-10 text-center text-xs text-gh-subtle">{C.burnLpScanRequired}</div>
          )}

          {connected && isScanning && (
            <div className="py-10 text-center">
              <div className="mb-2 text-xs text-gh-muted">{statusMsg}</div>
            </div>
          )}

          {connected && !isScanning && positions.length === 0 && (
            <div className="py-10 text-center">
              <div className="mb-2.5 text-sm text-gh-subtle">No positions</div>
              <div className="text-xs text-gh-muted">{C.burnLpNoPositions}</div>
            </div>
          )}

          {connected && positions.length > 0 && (
            <div className="flex flex-col gap-2.5">
              {positions.map((pos) => (
                <div
                  key={pos.lpTokenMint}
                  onClick={() => setSelectedLpPosition(pos)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') setSelectedLpPosition(pos);
                  }}
                  className={`cursor-pointer rounded-lg border p-3.5 transition-colors ${
                    selectedPosition?.lpTokenMint === pos.lpTokenMint
                      ? 'border-accent bg-info/10'
                      : 'border-gh-border bg-gh-bg hover:border-gh-border-subtle'
                  }`}
                >
                  <div className="mb-2 flex items-center justify-between">
                    <div>
                      <span className="text-xs font-bold text-accent">{pos.dex}</span>
                    </div>
                    <span className="text-[11px] text-positive">
                      ≈ ${pos.valueUSD.toFixed(2)}
                    </span>
                  </div>
                  <div className="mb-1.5 flex justify-between text-xs">
                    <span className="text-gh-muted">LP Tokens:</span>
                    <span className="font-mono font-bold text-gh-text">{pos.lpBalance}</span>
                  </div>
                  <div className="font-mono text-[10px] text-gh-subtle">
                    {pos.poolAddress.slice(0, 12)}…{pos.poolAddress.slice(-8)}
                  </div>
                </div>
              ))}
            </div>
          )}

          {statusMsg && !isScanning && (
            <div className="mt-3 text-center text-[11px] text-gh-muted">{statusMsg}</div>
          )}
        </div>

        {/* Right — configuration */}
        <div className="rounded-xl border border-gh-border-subtle bg-gh-card p-5">
          <h2 className="mt-0 mb-4 text-sm font-bold text-negative">Burn Configuration</h2>

          {!selectedPosition ? (
            <div className="py-10 text-center text-xs text-gh-subtle">
              {C.burnLpSelectPosition}
            </div>
          ) : (
            <>
              <div className="mb-5 rounded-lg bg-gh-bg p-3.5">
                <div className="mb-1.5 text-[11px] text-gh-muted">SELECTED POSITION</div>
                <div className="mb-1 text-sm font-bold text-accent">{selectedPosition.dex}</div>
                <div className="text-xs text-gh-muted">
                  LP Tokens: {selectedPosition.lpBalance}
                </div>
                <div className="mt-1.5 font-mono text-[10px] text-gh-subtle">
                  {selectedPosition.lpTokenMint.slice(0, 22)}…
                </div>
              </div>

              <div className="mb-5">
                <Label className="mb-2 block text-[11px] text-gh-muted">
                  {C.burnLpPercentLabel}:{' '}
                  <strong className="text-negative">{burnPercentage}%</strong>
                </Label>
                <input
                  type="range"
                  min="0"
                  max="100"
                  step="1"
                  value={burnPercentage}
                  onChange={(e) => setBurnPercentage(parseInt(e.target.value))}
                  className="h-1.5 w-full rounded bg-gh-border accent-red-500"
                  aria-label={C.burnLpPercentLabel}
                />
                <div className="mt-2 flex justify-between gap-1">
                  {[0, 25, 50, 75, 100].map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setBurnPercentage(p)}
                      className={`flex-1 cursor-pointer rounded py-1 text-[11px] transition-colors ${
                        burnPercentage === p
                          ? 'border-none bg-negative text-white'
                          : 'border border-gh-border bg-gh-bg text-gh-muted hover:border-gh-border-subtle'
                      }`}
                    >
                      {p}%
                    </button>
                  ))}
                </div>
              </div>

              <div className="mb-5 rounded-lg border border-negative/20 bg-gh-bg p-3.5">
                <div className="mb-1.5 text-[11px] text-gh-muted">{C.burnLpAmountLabel}</div>
                <div className="font-mono text-2xl font-bold text-negative">
                  {burnAmountDisplay} LP
                </div>
                <div className="mt-1 text-[11px] text-gh-subtle">
                  {burnPercentage === 100 ? C.burnLpFullPosition : `(${burnPercentage}% of position)`}
                </div>
              </div>

              {burnResult && (
                <div
                  className={`mb-3.5 rounded border p-3 ${
                    burnResult.success
                      ? 'border-positive/30 bg-positive/5'
                      : 'border-negative/30 bg-negative/5'
                  }`}
                >
                  <div
                    className={`text-xs ${burnResult.success ? 'text-positive' : 'text-negative'}`}
                  >
                    {burnResult.message}
                  </div>
                  {burnResult.txSignature && (
                    <TxLink
                      signature={burnResult.txSignature}
                      network={DEFAULT_NETWORK}
                      className="mt-2"
                    >
                      View on Explorer
                    </TxLink>
                  )}
                </div>
              )}

              <Button
                onClick={() => {
                  setConfirmText('');
                  setConfirmOpen(true);
                }}
                disabled={isLoading || burnRaw <= 0n || !connected || txDisabled}
                variant="destructive"
                className="w-full"
                aria-label={C.burnLpBurnButton}
              >
                {isLoading ? statusMsg || C.processingText : C.burnLpBurnButton}
              </Button>

              {txDisabled && (
                <p className="mt-2 text-center text-[11px] text-negative">
                  {C.txDisabledByNetwork}
                </p>
              )}
            </>
          )}
        </div>
      </div>

      {/* Typed-confirmation dialog (T5) */}
      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="text-negative">{C.burnLpDialogTitle}</DialogTitle>
            <DialogDescription>{C.burnLpDialogBody}</DialogDescription>
          </DialogHeader>
          <DialogBody className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5 rounded-lg border border-gh-border bg-gh-bg p-3 text-sm">
              <div className="flex justify-between">
                <span className="text-gh-muted">{C.burnLpDialogAmount}</span>
                <span className="font-mono text-negative">{burnAmountDisplay} LP</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gh-muted">{C.burnLpDialogPercent}</span>
                <span className="font-mono">{burnPercentage}%</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gh-muted">{C.burnLpDialogIrreversible}</span>
                <span className="text-negative">Yes</span>
              </div>
            </div>

            <div>
              <div className="mb-1.5 text-xs font-bold text-negative">
                {C.burnLpWarningsTitle}
              </div>
              <ul className="list-disc pl-5 text-xs leading-relaxed text-gh-muted">
                {BURN_WARNINGS.map((w) => (
                  <li key={w}>{w}</li>
                ))}
              </ul>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="burn-confirm">{C.burnLpDialogInputLabel}</Label>
              <Input
                id="burn-confirm"
                value={confirmText}
                onChange={(e) => setConfirmText(e.target.value)}
                placeholder="BURN"
                autoComplete="off"
                className="font-mono"
              />
            </div>
          </DialogBody>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setConfirmOpen(false)}>
              {C.cancelButton}
            </Button>
            <Button
              variant="destructive"
              disabled={!canBurn}
              loading={isLoading}
              onClick={executeBurnLiquidity}
              aria-label={C.burnLpConfirmButton}
            >
              {C.burnLpConfirmButton}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
