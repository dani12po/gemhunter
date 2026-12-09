'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import {
  PageHeader,
  Banner,
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  EmptyState,
  ErrorState,
  Stat,
  Skeleton,
  Button,
} from '@/components/ui';
import { TokenRow } from '@/components/app/TokenRow';
import { TradingNetworkBanners, useNetworkGuard } from '@/components/shared/TradingNetworkGuard';
import { useMarketFeed } from '@/hooks/useMarketFeed';
import { useWatchlist } from '@/hooks/useWatchlist';
import { getRecentActivity } from '@/lib/activity';
import { DEFAULT_NETWORK, IS_MAINNET } from '@/lib/network/defaults';
import { useAppContext } from '@/lib/context/AppContext';
import { OVERVIEW_CONTENT as C } from '@/content/overview';
import type { TokenData } from '@/lib/types';

// ── /api/market/summary ────────────────────────────────────────────────────────

interface MarketSummaryData {
  tokensScanned: number;
  topGainerSymbol: string;
  topGainerPercent: number;
  topNarrative: string;
  updatedAt: number;
}

interface MarketSummaryResponse {
  data: MarketSummaryData | null;
  updatedAt: number;
  source: string;
  stale: boolean;
}

async function fetchMarketSummary(): Promise<MarketSummaryResponse> {
  const res = await fetch('/api/market/summary');
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json() as Promise<MarketSummaryResponse>;
}

function secondsSince(ts: number): number {
  return Math.max(0, Math.round((Date.now() - ts) / 1000));
}

// ── Page ─────────────────────────────────────────────────────────────────────

export default function AppOverviewPage() {
  const { openSwapModal } = useAppContext();
  const { watchlist, toggleWatchlist, maxWatchlist } = useWatchlist();
  const { pending } = useNetworkGuard();

  // Market pulse
  const summary = useQuery({
    queryKey: ['market-summary'],
    queryFn: fetchMarketSummary,
    refetchInterval: 30_000,
    refetchIntervalInBackground: false,
    retry: 1,
  });

  // Live feed for top opportunities (same source as the scanner)
  const feed = useMarketFeed<TokenData>('both');
  // Stabilise the array reference so downstream useMemo hooks don't re-run on every render.
  const feedTokens = feed.data?.data;
  const allTokens = useMemo(() => feedTokens ?? [], [feedTokens]);

  const topOpportunities = useMemo(
    () => [...allTokens].sort((a, b) => b.skor - a.skor).slice(0, 5),
    [allTokens],
  );

  const gemCount = useMemo(() => allTokens.filter((t) => t.skor >= 80).length, [allTokens]);

  // Recent activity (localStorage) — re-read periodically
  const [activity, setActivity] = useState<ReturnType<typeof getRecentActivity>>([]);
  useEffect(() => {
    setActivity(getRecentActivity());
    const id = setInterval(() => setActivity(getRecentActivity()), 30_000);
    return () => clearInterval(id);
  }, []);

  const summaryData = summary.data?.data ?? null;
  const updatedTs = summary.data?.updatedAt ?? 0;

  return (
    <div className="space-y-6">
      <PageHeader title={C.pageTitle} subtitle={C.pageSubtitle} />

      {/* Conditional environment banners */}
      <div className="space-y-3">
        {IS_MAINNET && !process.env.NEXT_PUBLIC_SOLANA_RPC_URL && (
          <Banner variant="warning">
            RPC is not configured — mainnet-beta is selected but no custom endpoint is set. Add
            NEXT_PUBLIC_SOLANA_RPC_URL for reliable access.
          </Banner>
        )}
        {DEFAULT_NETWORK === 'devnet' && !pending && <Banner variant="info">{C.bannerDevnet}</Banner>}
        <TradingNetworkBanners />
      </div>

      {/* ── Market pulse ─────────────────────────────────────────────────── */}
      <section aria-labelledby="overview-pulse" className="space-y-2">
        <CardHeader id="overview-pulse" className="border-0 px-0 py-0">
          <CardTitle>
            {C.pulseTitle}
            {updatedTs > 0 && (
              <span className="ml-2 text-xs font-normal text-gh-muted">
                {C.pulseUpdatedAgo(secondsSince(updatedTs))}
              </span>
            )}
          </CardTitle>
          <Link href="/app/scanner" className="text-xs font-medium text-info hover:underline">
            View all tokens →
          </Link>
        </CardHeader>
        {summary.isError ? (
          <ErrorState message={C.pulseError} onRetry={() => void summary.refetch()} />
        ) : summaryData ? (
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat label={C.pulseTokens} value={summaryData.tokensScanned} />
            <Stat
              label={C.pulseTopGainer}
              value={summaryData.topGainerSymbol || '—'}
              delta={summaryData.topGainerPercent}
            />
            <Stat label={C.pulseNarrative} value={summaryData.topNarrative} />
            <Stat label={C.pulseGems} value={gemCount} />
          </div>
        ) : summary.isLoading ? (
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} variant="rect" className="h-20" />
            ))}
          </div>
        ) : (
          <ErrorState message={C.pulseError} onRetry={() => void summary.refetch()} />
        )}
      </section>

      {/* ── Top opportunities + Watchlist ───────────────────────────────── */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[2fr_1fr]">
        <Card>
          <CardHeader>
            <CardTitle>{C.topTitle}</CardTitle>
            <Link href="/app/scanner" className="text-xs font-medium text-info hover:underline">
              {C.topCta} →
            </Link>
          </CardHeader>
          <CardContent className="p-0">
            {feed.isLoading ? (
              <div className="space-y-2 p-3">
                {[0, 1, 2, 3, 4].map((i) => (
                  <Skeleton key={i} variant="line" />
                ))}
              </div>
            ) : topOpportunities.length === 0 ? (
              feed.isError ? (
                <div className="p-3">
                  <ErrorState message={C.pulseError} onRetry={() => void feed.refetch()} />
                </div>
              ) : (
                <EmptyState
                  title={C.topEmpty}
                  description={C.topEmptyDescription}
                  action={
                    <Link href="/app/scanner">
                      <Button variant="primary" size="sm">
                        {C.topCta}
                      </Button>
                    </Link>
                  }
                />
              )
            ) : (
              topOpportunities.map((t) => (
                <TokenRow
                  key={t.address}
                  token={t}
                  watched={watchlist.includes(t.address)}
                  onToggleWatch={toggleWatchlist}
                  onSwap={openSwapModal}
                />
              ))
            )}
          </CardContent>
        </Card>

        <div className="space-y-6">
          {/* Watchlist */}
          <Card>
            <CardHeader>
              <CardTitle>{C.watchlistTitle}</CardTitle>
              <span className="text-xs text-gh-muted">
                {C.watchlistCount(watchlist.length, maxWatchlist)}
              </span>
            </CardHeader>
            <CardContent>
              {watchlist.length === 0 ? (
                <EmptyState
                  title={C.watchlistEmpty}
                  description={C.watchlistEmptyDescription}
                  action={
                    <Link href="/app/scanner">
                      <Button variant="primary" size="sm">
                        {C.watchlistCta}
                      </Button>
                    </Link>
                  }
                />
              ) : (
                <ul className="space-y-1">
                  {watchlist.slice(0, 5).map((address) => (
                    <li
                      key={address}
                      className="flex items-center justify-between gap-2 rounded-sm border border-gh-border-subtle bg-gh-surface px-3 py-2"
                    >
                      <code className="truncate font-mono text-xs text-gh-muted">
                        {address.slice(0, 6)}…{address.slice(-4)}
                      </code>
                      <button
                        onClick={() => toggleWatchlist(address)}
                        className="text-xs text-gh-subtle hover:text-negative"
                        aria-label={`Remove ${address.slice(0, 6)} from watchlist`}
                      >
                        Remove
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          {/* Your plan */}
          <Card>
            <CardHeader>
              <CardTitle>{C.planTitle}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs text-gh-muted">{C.planCurrent}</div>
                  <div className="text-lg font-semibold text-gh-text">Free</div>
                </div>
                <span className="rounded-sm border border-positive/30 bg-positive/12 px-2 py-0.5 text-xs font-medium text-positive">
                  Active
                </span>
              </div>
              <p className="text-xs text-gh-muted">{C.planFreeNote}</p>
              <Link href="/app/subscription" className="block">
                <Button variant="secondary" size="sm" className="w-full">
                  {C.planViewPlans}
                </Button>
              </Link>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* ── Recent activity ─────────────────────────────────────────────── */}
      <Card>
        <CardHeader>
          <CardTitle>{C.activityTitle}</CardTitle>
        </CardHeader>
        <CardContent>
          {activity.length === 0 ? (
            <EmptyState title={C.activityEmpty} description={C.activityEmptyDescription} />
          ) : (
            <ul className="space-y-1">
              {activity.slice(0, 6).map((entry) => (
                <li
                  key={entry.signature}
                  className="flex items-center justify-between gap-3 border-b border-gh-border-subtle py-2 last:border-0"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-gh-text">
                      {C.activityLabel[entry.type]} · {entry.label}
                    </div>
                    <code className="font-mono text-xs text-gh-muted">
                      {entry.signature.slice(0, 8)}…{entry.signature.slice(-6)}
                    </code>
                  </div>
                  <span className="shrink-0 text-xs text-gh-muted">
                    {C.activityAgo(Math.max(1, secondsSince(entry.createdAt)))}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      {/* ── Quick actions ───────────────────────────────────────────────── */}
      <section aria-labelledby="overview-quick" className="space-y-2">
        <CardHeader id="overview-quick" className="border-0 px-0 py-0">
          <CardTitle>{C.quickTitle}</CardTitle>
        </CardHeader>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <QuickAction
            label={C.quickScan}
            description={C.quickScanDescription}
            href="/app/scanner"
          />
          <QuickAction
            label={C.quickSwap}
            description={C.quickSwapDescription}
            onClick={() => openSwapModal(null)}
          />
          <QuickAction
            label={C.quickCreate}
            description={C.quickCreateDescription}
            href="/app/create-token"
          />
          <QuickAction
            label={C.quickLiquidity}
            description={C.quickLiquidityDescription}
            href="/app/liquidity"
          />
        </div>
      </section>
    </div>
  );
}

function QuickAction({
  label,
  description,
  href,
  onClick,
}: {
  label: string;
  description: string;
  href?: string;
  onClick?: () => void;
}) {
  const body = (
    <div className="flex h-full flex-col rounded-md border border-gh-border-subtle bg-gh-card p-4 transition-colors hover:bg-gh-card-hover">
      <span className="text-sm font-semibold text-gh-text">{label}</span>
      <span className="mt-1 text-xs text-gh-muted">{description}</span>
    </div>
  );
  if (href) {
    return (
      <Link href={href} className="block h-full no-underline">
        {body}
      </Link>
    );
  }
  return (
    <button type="button" onClick={onClick} className="h-full text-left">
      {body}
    </button>
  );
}
