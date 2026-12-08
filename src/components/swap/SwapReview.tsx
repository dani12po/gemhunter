'use client';

/**
 * SwapReview — quote details: rate, price impact, minimum received,
 * route, platform fee, network fee, refresh countdown.
 * Price impact: amber Badge > 1%, red Badge > 5%.
 */

import React from 'react';
import { Badge } from '@/components/ui';
import { TRADE_CONTENT as C } from '@/content/trade';
import { formatTokenAmount } from '@/lib/swap/tokens';
import { priceImpactPct, routeLabels, type SwapQuote } from '@/lib/swap/quote';
import type { SwapToken } from '@/lib/swap/tokens';

interface SwapReviewProps {
  quote: SwapQuote;
  fromToken: SwapToken;
  toToken: SwapToken;
  amount: string;
  countdown: number;
}

export function priceImpactVariant(
  impact: number,
): 'neutral' | 'warning' | 'negative' {
  if (impact > 5) return 'negative';
  if (impact > 1) return 'warning';
  return 'neutral';
}

function impactLabel(impact: number): string {
  if (impact < 0.01) return '< 0.01%';
  return `${impact.toFixed(2)}%`;
}

export const SwapReview: React.FC<SwapReviewProps> = ({
  quote,
  fromToken,
  toToken,
  amount,
  countdown,
}) => {
  const impact = priceImpactPct(quote);
  const variant = priceImpactVariant(impact);
  const rate =
    amount && quote
      ? (
          Number(quote.outAmount) / 10 ** toToken.decimals / Number(amount)
        ).toFixed(6)
      : '—';

  return (
    <div className="rounded-lg border border-gh-border-subtle bg-gh-surface p-3 text-xs">
      <Row label={C.swapRateLabel}>
        {`1 ${fromToken.symbol} ≈ ${rate} ${toToken.symbol}`}
      </Row>
      <Row label={C.swapPriceImpactLabel}>
        <Badge variant={variant} dot>
          {impactLabel(impact)}
        </Badge>
      </Row>
      <Row label={C.swapMinReceivedLabel}>
        {`${formatTokenAmount(quote.otherAmountThreshold, toToken.decimals)} ${toToken.symbol}`}
      </Row>
      <Row label={C.swapRouteSummaryLabel}>
        <span className="font-mono text-info">{routeLabels(quote)}</span>
      </Row>
      <Row label={C.swapPlatformFeeLabel}>
        {quote.feesApplied ? C.swapFeesApplied : C.swapFeesNotApplied}
      </Row>
      <Row label={C.swapNetworkFeeLabel}>~0.00001 SOL</Row>
      <div className="mt-2 flex items-center justify-between border-t border-gh-border-subtle pt-2 text-gh-subtle">
        <span>{C.swapQuoteStale}</span>
        <span className={countdown <= 3 ? 'text-negative' : 'text-gh-subtle'}>
          {`${countdown}s`}
        </span>
      </div>
    </div>
  );
};

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="mb-1.5 flex items-center justify-between gap-2">
      <span className="text-gh-muted">{label}</span>
      <span className="text-gh-text">{children}</span>
    </div>
  );
}
