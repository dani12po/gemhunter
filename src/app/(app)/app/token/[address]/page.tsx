'use client';

import { use, useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { useQuery } from '@tanstack/react-query';
import {
  PageHeader,
  Banner,
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  Badge,
  Button,
  Skeleton,
  EmptyState,
  ErrorState,
  AddressChip,
  TokenAvatar,
  NetworkPill,
  StaleDataBadge,
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
} from '@/components/ui';
import { ScoreBreakdown } from '@/components/intelligence/ScoreBreakdown';
import { ChartSkeleton } from '@/components/charts/ChartSkeleton';
import { BuySellBar } from '@/components/charts/BuySellBar';
import { PriceImpactCurve } from '@/components/charts/PriceImpactCurve';
import type { TokenData } from '@/lib/types';

// ── Lazy-loaded heavy chart components ───────────────────────────────────────
// These are excluded from First Load JS via next/dynamic ssr:false.
const CandleChart = dynamic(
  () => import('@/components/charts/CandleChart').then((m) => m.CandleChart),
  { ssr: false, loading: () => <ChartSkeleton height={300} /> },
);

const LiquidityChart = dynamic(
  () => import('@/components/charts/LiquidityChart').then((m) => m.LiquidityChart),
  { ssr: false, loading: () => <ChartSkeleton height={180} /> },
);

// ── Tab IDs ──────────────────────────────────────────────────────────────────
const TAB_IDS = ['overview', 'chart', 'liquidity', 'holders', 'trades', 'risk'] as const;
type TabId = typeof TAB_IDS[number];

// ── API response shapes ──────────────────────────────────────────────────────

interface TokenDetailResponse {
  token: TokenData;
  marketData: Record<string, unknown>;
  updatedAt: number;
}

interface DepthEstimate {
  amount: number;
  priceImpactPct: string;
}

interface DepthResponse {
  data?: DepthEstimate[];
  status?: string;
  warnings?: string[];
}

// ── Helpers ──────────────────────────────────────────────────────────────────

function fmt(n: number | undefined | null, decimals = 2): string {
  if (n == null || !Number.isFinite(n)) return '—';
  return n.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}

function fmtUsd(n: number | undefined | null): string {
  if (n == null || !Number.isFinite(n)) return '—';
  if (n >= 1_000_000_000) return `$${(n / 1_000_000_000).toFixed(2)}B`;
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000) return `$${(n / 1_000).toFixed(2)}K`;
  return `$${n.toFixed(2)}`;
}

function fmtPrice(n: number): string {
  if (n === 0) return '$0.00';
  if (n >= 1) return `$${n.toFixed(4)}`;
  return `$${n.toPrecision(4)}`;
}

function deltaClass(v: number | undefined): string {
  if (v == null) return 'text-gh-muted';
  return v >= 0 ? 'text-positive' : 'text-negative';
}

function fmtDelta(v: number | undefined): string {
  if (v == null) return '—';
  return `${v >= 0 ? '+' : ''}${v.toFixed(2)}%`;
}

// ── Page ─────────────────────────────────────────────────────────────────────

export default function TokenDetailPage({ params }: { params: Promise<{ address: string }> }) {
  const { address } = use(params);

  // Active tab — synced with URL hash (?tab=chart)
  const [activeTab, setActiveTab] = useState<TabId>('overview');

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const tab = params.get('tab') as TabId | null;
    if (tab && TAB_IDS.includes(tab as TabId)) {
      setActiveTab(tab as TabId);
    }
  }, []);

  const handleTabChange = useCallback((tab: string) => {
    setActiveTab(tab as TabId);
    const url = new URL(window.location.href);
    url.searchParams.set('tab', tab);
    window.history.replaceState(null, '', url.toString());
  }, []);

  const query = useQuery<TokenDetailResponse, Error>({
    queryKey: ['token-detail', address],
    queryFn: async () => {
      const res = await fetch(`/api/market/token/${address}`);
      if (res.status === 404) throw new Error('TOKEN_NOT_FOUND');
      if (res.status === 422) {
        const body = (await res.json()) as { error?: { message?: string } };
        throw new Error(body.error?.message ?? 'CHAIN_NOT_SUPPORTED');
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.json() as Promise<TokenDetailResponse>;
    },
    retry: 1,
    staleTime: 15_000,
    refetchInterval: 30_000,
  });

  // Depth estimate — only fetch if we have token pair address
  const token = query.data?.token;
  const depthQuery = useQuery<DepthResponse, Error>({
    queryKey: ['market-depth', token?.pairAddress],
    queryFn: async () => {
      if (!token?.pairAddress) return {};
      const res = await fetch(`/api/market/liquidity/${token.pairAddress}`);
      if (!res.ok) return { status: 'unavailable', warnings: [`HTTP ${res.status}`] };
      return res.json() as Promise<DepthResponse>;
    },
    enabled: !!token?.pairAddress,
    staleTime: 60_000,
  });

  const updatedAt = query.data?.updatedAt ?? 0;
  const isChainNotSupported = query.error?.message?.includes('CHAIN_NOT_SUPPORTED') ||
    query.error?.message?.includes('EVM');

  // ── Loading state ─────────────────────────────────────────────────────────
  if (query.isLoading) {
    return (
      <div className="space-y-6">
        <PageHeader title="Token Detail" />
        <Card>
          <CardContent className="space-y-4 p-6">
            <Skeleton variant="rect" className="h-12 w-2/3" />
            <Skeleton variant="rect" className="h-8 w-1/2" />
          </CardContent>
        </Card>
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} variant="rect" className="h-20" />
          ))}
        </div>
      </div>
    );
  }

  // ── Chain-not-supported ───────────────────────────────────────────────────
  if (isChainNotSupported) {
    return (
      <div className="space-y-4">
        <PageHeader title="Token Detail" />
        <Banner variant="warning">
          Only Solana token addresses are supported. EVM token lookup is not yet available.
        </Banner>
      </div>
    );
  }

  // ── Token not found ───────────────────────────────────────────────────────
  if (query.error?.message === 'TOKEN_NOT_FOUND') {
    return (
      <div className="space-y-4">
        <PageHeader title="Token Detail" />
        <EmptyState
          title="Token not found"
          description="No pair data found for this address. The token may not have an active pair on supported DEXes."
          action={
            <Link href="/app/scanner">
              <Button variant="primary" size="sm">Go to Scanner</Button>
            </Link>
          }
        />
      </div>
    );
  }

  // ── Generic error ─────────────────────────────────────────────────────────
  if (query.isError) {
    return (
      <div className="space-y-4">
        <PageHeader title="Token Detail" />
        <ErrorState
          message="Failed to load token data. Please try again."
          onRetry={() => void query.refetch()}
        />
      </div>
    );
  }

  if (!token) return null;

  const riskDetails = token.risk?.details;
  const pairAddress = token.pairAddress;

  return (
    <div className="space-y-6">
      {/* ── Header ─────────────────────────────────────────────────────── */}
      <div className="flex flex-wrap items-start gap-4">
        <TokenAvatar src={token.imageUrl || undefined} symbol={token.simbol} size={48} />
        <div className="flex-1 min-w-0">
          <PageHeader
            title={`${token.simbol} — ${token.nama}`}
            subtitle="Token detail on Solana"
          />
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <NetworkPill network="mainnet-beta" />
            <AddressChip address={token.address} />
          </div>
        </div>
        <div className="flex gap-2 shrink-0">
          <Link href={`/app/swap?inputMint=${token.address}`}>
            <Button variant="primary" size="sm">Swap</Button>
          </Link>
        </div>
      </div>

      {/* ── Stale data warning ──────────────────────────────────────────── */}
      {updatedAt > 0 && (Date.now() - updatedAt) > 120_000 && (
        <Banner variant="warning">
          Market data may be outdated.{' '}
          <StaleDataBadge timestamp={updatedAt} />
        </Banner>
      )}

      {/* ── Price panel ────────────────────────────────────────────────── */}
      <Card>
        <CardHeader>
          <CardTitle>Price &amp; Market</CardTitle>
          {updatedAt > 0 && <StaleDataBadge timestamp={updatedAt} />}
        </CardHeader>
        <CardContent>
          <div className="mb-4">
            <div className="text-3xl font-bold font-mono text-gh-text tabular-nums">
              {fmtPrice(token.harga)}
            </div>
            <div className="mt-1 text-xs text-gh-muted">
              Source: DexScreener · Pair:{' '}
              <code className="font-mono">{token.pairAddress}</code>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-4 border-t border-gh-border-subtle pt-4 sm:grid-cols-6">
            <PriceChange label="5m" value={token.priceChange5m} />
            <PriceChange label="1h" value={token.priceChange1h} />
            <PriceChange label="24h" value={token.priceChange24h} />
            <MetricCell label="Liquidity" value={fmtUsd(token.liquidity)} />
            <MetricCell label="Volume 24h" value={fmtUsd(token.volume24h)} />
            <MetricCell label="Market Cap" value={token.marketCap ? fmtUsd(token.marketCap) : '—'} />
          </div>
        </CardContent>
      </Card>

      {/* ── Tabs ────────────────────────────────────────────────────────── */}
      <Tabs value={activeTab} onValueChange={handleTabChange}>
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="chart">Chart</TabsTrigger>
          <TabsTrigger value="liquidity">Liquidity</TabsTrigger>
          <TabsTrigger value="holders">Holders</TabsTrigger>
          <TabsTrigger value="trades">Trades</TabsTrigger>
          <TabsTrigger value="risk">Risk</TabsTrigger>
        </TabsList>

        {/* ── Overview ─────────────────────────────────────────────────── */}
        <TabsContent value="overview" className="mt-4 space-y-4">
          <ScoreBreakdown token={token} />

          {/* Buy/sell pressure */}
          {(token.buys24h != null || token.sells24h != null) && (
            <Card>
              <CardHeader>
                <CardTitle>Buy / Sell Pressure (24h)</CardTitle>
              </CardHeader>
              <CardContent>
                <BuySellBar
                  buys={token.buys24h ?? 0}
                  sells={token.sells24h ?? 0}
                />
              </CardContent>
            </Card>
          )}

          {/* Price impact */}
          <Card>
            <CardHeader>
              <CardTitle>Price Impact Estimate</CardTitle>
            </CardHeader>
            <CardContent>
              <PriceImpactCurve
                estimates={depthQuery.data?.data}
                unavailable={!depthQuery.data?.data || depthQuery.data.data.length === 0}
              />
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── Chart ────────────────────────────────────────────────────── */}
        <TabsContent value="chart" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle>Price Chart</CardTitle>
            </CardHeader>
            <CardContent>
              {pairAddress ? (
                <CandleChart pairAddress={pairAddress} initialTimeframe="1h" />
              ) : (
                <p className="text-sm text-gh-muted">
                  Pair address unavailable — chart cannot be loaded.
                </p>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── Liquidity ────────────────────────────────────────────────── */}
        <TabsContent value="liquidity" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle>Liquidity</CardTitle>
            </CardHeader>
            <CardContent>
              {pairAddress ? (
                <LiquidityChart pairAddress={pairAddress} />
              ) : (
                <p className="text-sm text-gh-muted">Pair address unavailable.</p>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── Holders — Coming in P05 ───────────────────────────────────── */}
        <TabsContent value="holders" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle>Holders</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex flex-col items-center gap-3 py-8 text-center">
                <span className="text-2xl">📊</span>
                <p className="text-sm font-medium text-gh-text">
                  Holder analysis coming in P05
                </p>
                <p className="max-w-xs text-xs text-gh-muted">
                  Detailed holder distribution, whale tracking, and bubble map
                  visualization are planned for the next upgrade pack.
                </p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── Trades — Coming in P05 ────────────────────────────────────── */}
        <TabsContent value="trades" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle>Recent Trades</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex flex-col items-center gap-3 py-8 text-center">
                <span className="text-2xl">📋</span>
                <p className="text-sm font-medium text-gh-text">
                  Trade feed coming in P05
                </p>
                <p className="max-w-xs text-xs text-gh-muted">
                  Live and recent trade history, whale transaction alerts, and
                  on-chain activity feed are planned for the next upgrade pack.
                </p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── Risk ─────────────────────────────────────────────────────── */}
        <TabsContent value="risk" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle>Risk Indicators</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <Banner variant="warning">
                Risk indicators are heuristic signals derived from on-chain data. They are not
                investment advice. &apos;Unknown&apos; means the data could not be determined — it
                does not mean safe.
              </Banner>

              {/* Authority flags */}
              <div>
                <h3 className="mb-2 text-sm font-semibold text-gh-text">Token Permissions</h3>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <PermissionRow
                    label="Mint authority"
                    value={
                      riskDetails == null
                        ? 'unknown'
                        : riskDetails.mintAuthorityRevoked
                        ? 'revoked'
                        : 'active'
                    }
                  />
                  <PermissionRow
                    label="Freeze authority"
                    value={
                      riskDetails == null
                        ? 'unknown'
                        : riskDetails.freezeAuthorityRevoked
                        ? 'revoked'
                        : 'active'
                    }
                  />
                  <PermissionRow label="Liquidity lock" value="unknown" />
                  {token.top10HolderPercent != null && (
                    <PermissionRow
                      label="Top-10 holder %"
                      value={`${fmt(token.top10HolderPercent, 1)}%`}
                      numeric
                      risk={
                        token.top10HolderPercent > 80
                          ? 'high'
                          : token.top10HolderPercent > 60
                          ? 'medium'
                          : 'low'
                      }
                    />
                  )}
                </div>
              </div>

              {/* Red flags */}
              {token.redFlags && token.redFlags.length > 0 && (
                <div>
                  <h3 className="mb-2 text-sm font-semibold text-gh-text">Findings</h3>
                  <ul className="space-y-1">
                    {token.redFlags.map((flag, i) => (
                      <li key={i} className="flex items-center gap-2 text-sm">
                        <Badge variant="warning" size="sm">flag</Badge>
                        <span className="text-gh-text">{flag}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {(!token.redFlags || token.redFlags.length === 0) && riskDetails != null && (
                <p className="text-sm text-gh-muted">
                  No automated red flags detected. This does not indicate the token is safe — always
                  do your own research.
                </p>
              )}

              {riskDetails == null && (
                <p className="text-sm text-gh-muted">
                  Detailed risk data unavailable for this token.
                </p>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* ── Back link ───────────────────────────────────────────────────── */}
      <div>
        <Link href="/app/scanner" className="text-sm text-info hover:underline">
          ← Back to Scanner
        </Link>
      </div>
    </div>
  );
}

// ── Sub-components ────────────────────────────────────────────────────────────

function PriceChange({ label, value }: { label: string; value: number | undefined }) {
  return (
    <div className="text-center">
      <div className="text-[10px] uppercase tracking-wider text-gh-muted">{label}</div>
      <div className={`text-sm font-mono font-semibold tabular-nums ${deltaClass(value)}`}>
        {fmtDelta(value)}
      </div>
    </div>
  );
}

function MetricCell({ label, value }: { label: string; value: string }) {
  return (
    <div className="text-center">
      <div className="text-[10px] uppercase tracking-wider text-gh-muted">{label}</div>
      <div className="text-sm font-mono font-semibold tabular-nums text-gh-text">{value}</div>
    </div>
  );
}

function PermissionRow({
  label,
  value,
  numeric = false,
  risk,
}: {
  label: string;
  value: string;
  numeric?: boolean;
  risk?: 'high' | 'medium' | 'low';
}) {
  let badgeVariant: 'negative' | 'warning' | 'positive' | 'neutral' = 'neutral';
  if (!numeric) {
    if (value === 'active') badgeVariant = 'negative';
    else if (value === 'revoked') badgeVariant = 'positive';
    else badgeVariant = 'neutral';
  } else if (risk) {
    badgeVariant = risk === 'high' ? 'negative' : risk === 'medium' ? 'warning' : 'positive';
  }

  return (
    <div className="flex items-center justify-between gap-2 rounded-sm border border-gh-border-subtle bg-gh-surface px-3 py-2">
      <span className="text-sm text-gh-muted">{label}</span>
      <Badge variant={badgeVariant} size="sm">{value}</Badge>
    </div>
  );
}
