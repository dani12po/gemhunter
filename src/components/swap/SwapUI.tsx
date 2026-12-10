'use client';

/**
 * SwapUI — orchestrator for the swap experience. Delegates to
 * SwapForm / SwapSettings / SwapReview / SwapStatus / SwapConfirm and the
 * useSwapQuote / useTokenBalances hooks. Kept thin (< 250 lines).
 * Execution: deserialize → sendTransaction → confirmTransaction
 * ({signature, blockhash, lastValidBlockHeight}); errors via mapSolanaError.
 */

import React, { useEffect, useMemo, useState } from 'react';
import { useConnection, useWallet } from '@solana/wallet-adapter-react';
import { VersionedTransaction } from '@solana/web3.js';
import { toast } from 'sonner';
import { Banner, Button, TxLink } from '@/components/ui';
import { useNetworkGuard } from '@/components/shared/TradingNetworkGuard';
import { TRADE_CONTENT as C } from '@/content/trade';
import { mapSolanaError } from '@/lib/errors/solana';
import { logActivity } from '@/lib/activity';
import { DEFAULT_NETWORK } from '@/lib/network/defaults';
import { priceImpactPct, type SwapQuote } from '@/lib/swap/quote';
import { useTokenBalances } from '@/hooks/useTokenBalances';
import { useSwapQuote } from '@/hooks/useSwapQuote';
import type { TokenData } from '@/lib/types';
import { heldTokensFromBalances, swapTokenFromTokenData } from '@/lib/swap/balances';
import {
  amountToRaw, formatTokenAmount, rawToAmountString, SOL_TOKEN, DEFAULT_TO_TOKEN, type SwapToken,
} from '@/lib/swap/tokens';
import { SwapForm } from './SwapForm';
import { SwapSettings } from './SwapSettings';
import { SwapReview } from './SwapReview';
import { SwapStatus, type SwapTxStatus } from './SwapStatus';
import { SwapConfirm } from './SwapConfirm';
import { TokenSelectorModal } from './TokenSelectorModal';

interface SwapUIProps {
  /** Pre-select the TO token (from scanner / token card) */
  initialToToken?: TokenData;
}

export default function SwapUI({ initialToToken }: SwapUIProps) {
  const { connection } = useConnection();
  const { publicKey, sendTransaction, connected } = useWallet();
  const { txDisabled } = useNetworkGuard();

  const [fromToken, setFromToken] = useState<SwapToken>(SOL_TOKEN);
  const [toToken, setToToken] = useState<SwapToken>(
    initialToToken ? swapTokenFromTokenData(initialToToken) : DEFAULT_TO_TOKEN,
  );

  // Resolve real metadata (decimals) for a scanner-provided token
  useEffect(() => {
    if (!initialToToken) return;
    let cancelled = false;
    fetch(`/api/jupiter/token-info?mint=${encodeURIComponent(initialToToken.address)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((info: (SwapToken & { decimals: number }) | null) => {
        if (cancelled || !info) return;
        setToToken((prev) => ({ ...prev, decimals: info.decimals, name: info.name || prev.name }));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [initialToToken]);

  const [amount, setAmount] = useState('');
  const [slippageBps, setSlippageBps] = useState(50);
  const [selector, setSelector] = useState<'from' | 'to' | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [txStatus, setTxStatus] = useState<SwapTxStatus>('idle');
  const [txSignature, setTxSignature] = useState<string | undefined>();
  const [txError, setTxError] = useState<string | null>(null);
  const balances = useTokenBalances();
  const rawAmount = useMemo(() => amountToRaw(amount, fromToken.decimals), [amount, fromToken.decimals]);

  const quoteQuery = useSwapQuote(
    { inputMint: fromToken.mint, outputMint: toToken.mint, rawAmount, slippageBps },
    fromToken.mint !== toToken.mint,
  );
  const quote = quoteQuery.quote;
  const impact = priceImpactPct(quote);
  const isHighRisk = initialToToken?.risk?.score === 'HIGH';
  const userTokens: SwapToken[] = useMemo(
    () => heldTokensFromBalances(balances.data),
    [balances.data],
  );

  const executeSwap = async (q: SwapQuote) => {
    if (!publicKey || !connected) {
      toast.error(C.walletNotConnected);
      return;
    }
    setTxStatus('pending');
    setTxError(null);
    try {
      const res = await fetch('/api/jupiter/swap', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        // No fee fields — the server derives them from env (GH-S03)
        body: JSON.stringify({
          quoteResponse: q,
          userPublicKey: publicKey.toBase58(),
          wrapAndUnwrapSol: true,
          dynamicComputeUnitLimit: true,
          prioritizationFeeLamports: 'auto',
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error((data as { error?: string })?.error ?? `Swap API error: ${res.status}`);
      }
      const tx = VersionedTransaction.deserialize(Buffer.from(data.swapTransaction, 'base64'));
      const signature = await sendTransaction(tx, connection);
      const { blockhash, lastValidBlockHeight } = await connection.getLatestBlockhash('confirmed');
      await connection.confirmTransaction(
        { signature, blockhash, lastValidBlockHeight },
        'confirmed',
      );
      const out = formatTokenAmount(q.outAmount, toToken.decimals);
      setTxSignature(signature);
      setTxStatus('success');
      // Local activity log — signature + symbols only, no amounts (privacy)
      logActivity(
        'swap',
        signature,
        `${fromToken.symbol} → ${toToken.symbol}`,
      );
      toast.success(C.swapTxSuccess, {
        description: `${out} ${toToken.symbol}`,
        action: (
          <TxLink signature={signature} network={DEFAULT_NETWORK}>
            View
          </TxLink>
        ),
      });
      setAmount('');
      balances.refetch();
    } catch (err) {
      const friendly = mapSolanaError(err);
      setTxError(friendly);
      setTxStatus('error');
      toast.error(friendly);
    }
  };

  const onSwapClick = () => {
    if (!connected) {
      toast.error(C.walletNotConnected);
      return;
    }
    if (!quote) return;
    // Additional confirmation when price impact is dangerous or the token
    // is flagged HIGH risk by the scanner (banner — non-blocking).
    if (impact > 5 || isHighRisk) {
      setConfirmOpen(true);
      return;
    }
    void executeSwap(quote);
  };

  const fromBalance = balances.formatted(fromToken.mint, fromToken.decimals);
  const toBalance = balances.formatted(toToken.mint, toToken.decimals);

  const buttonLabel = !connected
    ? C.connectWallet
    : txStatus === 'pending'
      ? C.processingText
      : !quote
        ? C.swapEnterAmount
        : `${C.swapButtonLabel} ${fromToken.symbol} → ${toToken.symbol}`;

  return (
    <div className="w-full space-y-3">
      <SwapForm
        fromToken={fromToken}
        toToken={toToken}
        amount={amount}
        fromBalance={fromBalance}
        toBalance={toBalance}
        output={quote ? formatTokenAmount(quote.outAmount, toToken.decimals) : null}
        loadingQuote={quoteQuery.isLoading}
        onAmountChange={(v) => {
          setAmount(v);
          setTxStatus('idle');
        }}
        onFlip={() => {
          setFromToken(toToken);
          setToToken(fromToken);
          setAmount('');
          setTxStatus('idle');
        }}
        onSelectFrom={() => setSelector('from')}
        onSelectTo={() => setSelector('to')}
        onMax={() => {
          const raw = balances.raw(fromToken.mint);
          if (raw && raw > 0n) setAmount(rawToAmountString(raw, fromToken.decimals));
        }}
      />

      <SwapSettings slippageBps={slippageBps} onSlippageChange={setSlippageBps} />

      {quote && (
        <SwapReview
          quote={quote} fromToken={fromToken} toToken={toToken}
          amount={amount} countdown={quoteQuery.countdown}
        />
      )}

      {quoteQuery.error && !quote && (
        <Banner variant="error">{C.swapQuoteError}</Banner>
      )}

      {quote && impact > 5 && (
        <Banner variant="error">
          Price impact is <strong>{impact.toFixed(2)}%</strong> — this trade will significantly move the market price. Proceed with caution.
        </Banner>
      )}

      <SwapStatus status={txStatus} signature={txSignature} error={txError} />

      {txDisabled && <Banner variant="warning">{C.txDisabledByNetwork}</Banner>}

      <Button
        variant="primary"
        className="w-full"
        disabled={!connected || !quote || txStatus === 'pending' || txDisabled}
        onClick={onSwapClick}
      >
        {buttonLabel}
      </Button>

      {selector && (
        <TokenSelectorModal
          open
          onSelect={(token) => {
            (selector === 'from' ? setFromToken : setToToken)(token);
            setSelector(null);
          }}
          onClose={() => setSelector(null)}
          disabledMint={selector === 'from' ? toToken.mint : fromToken.mint}
          balances={Object.fromEntries(
            userTokens.map((t) => [t.mint, balances.formatted(t.mint, t.decimals)]),
          )}
          userTokens={userTokens}
        />
      )}

      {quote && (
        <SwapConfirm
          open={confirmOpen}
          onOpenChange={setConfirmOpen}
          onConfirm={() => {
            setConfirmOpen(false);
            void executeSwap(quote);
          }}
          quote={quote}
          fromToken={fromToken}
          toToken={toToken}
          amount={amount}
          countdown={quoteQuery.countdown}
          highRisk={isHighRisk}
        />
      )}
    </div>
  );
}
