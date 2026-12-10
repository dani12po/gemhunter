'use client';

import { use, useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { useQuery } from '@tanstack/react-query';
import { Star, Copy, Terminal, Check, Printer } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  PageHeader,
  Banner,
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  Badge,
  Button,
  CopyButton,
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
import { AnimatedNumber } from '@/components/motion/AnimatedNumber';
import { Stagger, StaggerItem } from '@/components/motion/Stagger';
import { TrialGate } from '@/components/entitlements/TrialGate';
import { explorerAddressUrl } from '@/lib/explorer';
import { fadeUp } from '@/lib/motion';
import type { TokenData } from '@/lib/types';

// ── Lazy-loaded heavy chart components ───────────────────────────────────────
const CandleChart = dynamic(
  () => import('@/components/charts/CandleChart').then((m) => m.CandleChart),
  { ssr: false, loading: () => <ChartSkeleton height={300} /> },
);

const LiquidityChart = dynamic(
  () => import('@/components/charts/LiquidityChart').then((m) => m.LiquidityChart),
  { ssr: false, loading: () => <ChartSkeleton height={180} /> },
);

// ── Tab IDs ──────────────────────────────────────────────────────────────────
const TAB_IDS = ['overview', 'chart', 'liquidity', 'holders', 'trades', 'risk', 'ai'] as const;
type TabId = typeof TAB_IDS[number];

// ── Disclaimer text ──────────────────────────────────────────────────────────
const DISCLAIMER =
  'GEM HUNTER provides market data and analysis tools, not financial advice. Crypto assets are highly volatile.';
const RISK_DISCLAIMER =
  'Risk indicators are based on observable on-chain data. They do not guarantee safety or predict outcomes.';

// ── API shapes ───────────────────────────────────────────────────────────────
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

interface AiEvidence {
  source: string;
  observedAt: number;
  data: Record<string, unknown>;
}

interface AiAnalysisResponse {
  text: string;
  evidences: AiEvidence[];
  confidence: 'high' | 'medium' | 'low';
  isModelGenerated: boolean;
  warnings: string[];
  quotaRemaining?: number;
  modelId?: string;
  generatedAt?: number;
  evidenceSources?: string[];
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

// ── Watchlist helpers ─────────────────────────────────────────────────────────
const WL_KEY = 'gem_watchlist';
function getWatchlist(): string[] {
  try { return JSON.parse(localStorage.getItem(WL_KEY) ?? '[]') as string[]; }
  catch { return []; }
}
function toggleWatchlist(address: string): boolean {
  const list = getWatchlist();
  const idx = list.indexOf(address);
  if (idx === -1) { list.push(address); } else { list.splice(idx, 1); }
  localStorage.setItem(WL_KEY, JSON.stringify(list));
  return idx === -1;
}

// ── Copy-report helper ────────────────────────────────────────────────────────
function buildMarkdownReport(token: TokenData, updatedAt: number): string {
  const lines: string[] = [];
  const ts = updatedAt ? new Date(updatedAt).toISOString() : new Date().toISOString();
  lines.push(`# Token Report: ${token.simbol} — ${token.nama}`);
  lines.push(`**Address:** ${token.address}`);
  lines.push(`**Chain:** Solana (mainnet-beta)`);
  lines.push(`**Timestamp:** ${ts}`);
  lines.push('');
  lines.push('## Price & Market');
  lines.push(`- Price: ${fmtPrice(token.harga)}`);
  lines.push(`- Liquidity: ${fmtUsd(token.liquidity)}`);
  lines.push(`- Volume 24h: ${fmtUsd(token.volume24h)}`);
  lines.push(`- Market Cap: ${token.marketCap ? fmtUsd(token.marketCap) : '—'}`);
  lines.push(`- Price Change 24h: ${fmtDelta(token.priceChange24h)}`);
  lines.push('');
  lines.push('## Risk Findings');
  if (token.redFlags && token.redFlags.length > 0) {
    for (const flag of token.redFlags) {
      lines.push(`- ⚠ ${flag}`);
    }
  } else {
    lines.push('- No automated flags detected. This does not indicate the token is free of risk.');
  }
  lines.push('');
  lines.push('## Token Permissions');
  const rd = token.risk?.details;
  lines.push(`- Mint authority: ${rd == null ? 'unknown — not observed' : rd.mintAuthorityRevoked ? 'revoked' : 'active'}`);
  lines.push(`- Freeze authority: ${rd == null ? 'unknown — not observed' : rd.freezeAuthorityRevoked ? 'revoked' : 'active'}`);
  if (token.top10HolderPercent != null) {
    lines.push(`- Top-10 holder %: ${fmt(token.top10HolderPercent, 1)}%`);
  }
  lines.push('');
  lines.push('## Sources');
  lines.push(`- Market data: DexScreener (pair: ${token.pairAddress ?? 'unknown'})`);
  lines.push(`- Explorer: ${explorerAddressUrl(token.address, 'mainnet-beta')}`);
  lines.push('');
  lines.push(`> **Disclaimer:** ${DISCLAIMER}`);
  lines.push(`> ${RISK_DISCLAIMER}`);
  return lines.join('\n');
}

// ── Page ─────────────────────────────────────────────────────────────────────
export default function TokenDetailPage({ params }: { params: Promise<{ address: string }> }) {
  const { address } = use(params);

  const [activeTab, setActiveTab] = useState<TabId>('overview');
  const [isWatched, setIsWatched] = useState(false);
  const [printClicked, setPrintClicked] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const tab = params.get('tab') as TabId | null;
    if (tab && TAB_IDS.includes(tab)) setActiveTab(tab);
    setIsWatched(getWatchlist().includes(address));
  }, [address]);

  const handleTabChange = useCallback((tab: string) => {
    setActiveTab(tab as TabId);
    const url = new URL(window.location.href);
    url.searchParams.set('tab', tab);
    window.history.replaceState(null, '', url.toString());
  }, []);

  const handleWatchlist = useCallback(() => {
    const nowWatched = toggleWatchlist(address);
    setIsWatched(nowWatched);
  }, [address]);

  const handlePrint = useCallback(() => {
    setPrintClicked(true);
    setTimeout(() => {
      window.print();
      setPrintClicked(false);
    }, 150);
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

  const aiQuery = useQuery<AiAnalysisResponse, Error>({
    queryKey: ['ai-analyze', address],
    queryFn: async () => {
      const res = await fetch('/api/ai/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'token', tokenAddress: address }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.json() as Promise<AiAnalysisResponse>;
    },
    enabled: activeTab === 'ai',
    staleTime: 120_000,
    retry: 0,
  });

  const updatedAt = query.data?.updatedAt ?? 0;
  const isChainNotSupported = query.error?.message?.includes('CHAIN_NOT_SUPPORTED') || query.error?.message?.includes('EVM');

  // ── Loading ───────────────────────────────────────────────────────────────
  if (query.isLoading) {
    return (
      <div className="space-y-6 print:hidden">
        <PageHeader title="Token Detail" />
        <Card>
          <CardContent className="space-y-4 p-6">
            <Skeleton variant="rect" className="h-12 w-2/3" />
            <Skeleton variant="rect" className="h-8 w-1/2" />
          </CardContent>
        </Card>
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {[0, 1, 2, 3].map((i) => <Skeleton key={i} variant="rect" className="h-20" />)}
        </div>
      </div>
    );
  }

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

  if (query.error?.message === 'TOKEN_NOT_FOUND') {
    return (
      <div className="space-y-4">
        <PageHeader title="Token Detail" />
        <EmptyState
          title="Token not found"
          description="No pair data found for this address. The token may not have an active pair on supported DEXes."
          action={<Link href="/app/scanner"><Button variant="primary" size="sm">Go to Scanner</Button></Link>}
        />
      </div>
    );
  }

  if (query.isError) {
    return (
      <div className="space-y-4">
        <PageHeader title="Token Detail" />
        <ErrorState message="Failed to load token data. Please try again." onRetry={() => void query.refetch()} />
      </div>
    );
  }

  if (!token) return null;

  const riskDetails = token.risk?.details;
  const pairAddress = token.pairAddress;

  return (
    <div className="space-y-4">
      {/* ── Sticky header ──────────────────────────────────────────────── */}
      <div className="sticky top-0 z-30 -mx-4 flex h-10 items-center gap-3 border-b border-gh-border-subtle bg-gh-bg/95 px-4 backdrop-blur-sm print:hidden">
        <TokenAvatar src={token.imageUrl || undefined} symbol={token.simbol} size={24} />
        <span className="shrink-0 text-sm font-semibold text-gh-text">{token.simbol}</span>
        <NetworkPill network="mainnet-beta" />
        {/* Animated price with green/red flash */}
        <span className="font-mono text-sm tabular-nums text-gh-text">
          <AnimatedNumber
            value={token.harga}
            format={fmtPrice}
            flash
          />
        </span>
        {token.priceChange24h != null && (
          <span className={`text-xs font-mono tabular-nums ${deltaClass(token.priceChange24h)}`}>
            {fmtDelta(token.priceChange24h)}
          </span>
        )}
        <div className="ml-auto flex items-center gap-1.5">
          {/* Watchlist star */}
          <button
            type="button"
            onClick={handleWatchlist}
            aria-label={isWatched ? 'Remove from watchlist' : 'Add to watchlist'}
            className={`rounded p-1 transition-colors hover:bg-gh-card-hover focus-visible:outline-2 ${
              isWatched ? 'text-accent' : 'text-gh-muted hover:text-gh-text'
            }`}
          >
            <Star size={14} fill={isWatched ? 'currentColor' : 'none'} aria-hidden />
          </button>
          {/* Copy address */}
          <CopyAddressButton address={token.address} />
          {/* Open in Terminal */}
          <Link
            href={`/app/terminal?token=${token.address}`}
            aria-label="Open in Terminal"
            className="flex items-center gap-1 rounded p-1 text-gh-muted hover:bg-gh-card-hover hover:text-gh-text focus-visible:outline-2"
          >
            <Terminal size={14} aria-hidden />
          </Link>
        </div>
      </div>

      {/* ── Stale data warning ─────────────────────────────────────────── */}
      {updatedAt > 0 && (Date.now() - updatedAt) > 120_000 && (
        <Banner variant="warning">
          Market data may be outdated. <StaleDataBadge timestamp={updatedAt} />
        </Banner>
      )}

      {/* ── Full header (non-sticky, for context) ──────────────────────── */}
      <div className="flex flex-wrap items-start gap-4 print:flex">
        <TokenAvatar src={token.imageUrl || undefined} symbol={token.simbol} size={48} />
        <div className="flex-1 min-w-0">
          <PageHeader title={`${token.simbol} — ${token.nama}`} subtitle="Token detail on Solana" />
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <NetworkPill network="mainnet-beta" />
            <AddressChip address={token.address} />
          </div>
        </div>
        <div className="flex gap-2 shrink-0 print:hidden">
          {/* Copy report */}
          <CopyButton
            value={() => buildMarkdownReport(token, updatedAt)}
            label="Copy report"
            copiedLabel="Copied"
            variant="secondary"
            size="sm"
          />
          {/* Print/PDF */}
          <button
            type="button"
            onClick={handlePrint}
            aria-label="Print report"
            className={`inline-flex items-center gap-1.5 rounded-md border border-gh-border bg-gh-raised px-2.5 py-1 text-xs text-gh-text transition-colors hover:bg-gh-card-hover focus-visible:outline-2 ${printClicked ? 'opacity-70' : ''}`}
          >
            <Printer size={12} aria-hidden />
            Print
          </button>
          <Link href={`/app/swap?inputMint=${token.address}`}>
            <Button variant="primary" size="sm">Swap</Button>
          </Link>
        </div>
      </div>

      {/* ── Price panel (print-visible) ────────────────────────────────── */}
      <Card className="print:border-0 print:shadow-none">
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
              Source: DexScreener · Pair: <code className="font-mono">{token.pairAddress}</code>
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

      {/* ── Disclaimer (always visible, print too) ────────────────────── */}
      <p className="text-xs text-gh-muted print:block">{DISCLAIMER}</p>

      {/* ── Tabs ──────────────────────────────────────────────────────── */}
      <Tabs value={activeTab} onValueChange={handleTabChange}>
        <TabsList className="print:hidden">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="chart">Chart</TabsTrigger>
          <TabsTrigger value="liquidity">Liquidity</TabsTrigger>
          <TabsTrigger value="holders">Holders</TabsTrigger>
          <TabsTrigger value="trades">Trades</TabsTrigger>
          <TabsTrigger value="risk">Risk</TabsTrigger>
          <TabsTrigger value="ai">AI</TabsTrigger>
        </TabsList>

        {/* ── Overview ───────────────────────────────────────────────── */}
        <TabsContent value="overview" className="mt-4">
          <AnimatePresence mode="wait">
            <motion.div
              key="overview"
              variants={fadeUp}
              initial="hidden"
              animate="visible"
              className="space-y-4"
            >
              <ScoreBreakdown token={token} />

              {(token.buys24h != null || token.sells24h != null) && (
                <Card>
                  <CardHeader><CardTitle>Buy / Sell Pressure (24h)</CardTitle></CardHeader>
                  <CardContent>
                    <BuySellBar buys={token.buys24h ?? 0} sells={token.sells24h ?? 0} />
                  </CardContent>
                </Card>
              )}

              <Card>
                <CardHeader><CardTitle>Price Impact Estimate</CardTitle></CardHeader>
                <CardContent>
                  <PriceImpactCurve
                    estimates={depthQuery.data?.data}
                    unavailable={!depthQuery.data?.data || depthQuery.data.data.length === 0}
                  />
                </CardContent>
              </Card>
            </motion.div>
          </AnimatePresence>
        </TabsContent>

        {/* ── Chart ────────────────────────────────────────────────────── */}
        <TabsContent value="chart" className="mt-4">
          <AnimatePresence mode="wait">
            <motion.div key="chart" variants={fadeUp} initial="hidden" animate="visible">
              <Card>
                <CardHeader><CardTitle>Price Chart</CardTitle></CardHeader>
                <CardContent>
                  {pairAddress ? (
                    <CandleChart pairAddress={pairAddress} initialTimeframe="1h" />
                  ) : (
                    <p className="text-sm text-gh-muted">Pair address unavailable — chart cannot be loaded.</p>
                  )}
                </CardContent>
              </Card>
            </motion.div>
          </AnimatePresence>
        </TabsContent>

        {/* ── Liquidity ────────────────────────────────────────────────── */}
        <TabsContent value="liquidity" className="mt-4">
          <AnimatePresence mode="wait">
            <motion.div key="liquidity" variants={fadeUp} initial="hidden" animate="visible">
              <Card>
                <CardHeader><CardTitle>Liquidity</CardTitle></CardHeader>
                <CardContent>
                  {pairAddress ? (
                    <LiquidityChart pairAddress={pairAddress} />
                  ) : (
                    <p className="text-sm text-gh-muted">Pair address unavailable.</p>
                  )}
                </CardContent>
              </Card>
            </motion.div>
          </AnimatePresence>
        </TabsContent>

        {/* ── Holders ───────────────────────────────────────────────────── */}
        <TabsContent value="holders" className="mt-4">
          <AnimatePresence mode="wait">
            <motion.div key="holders" variants={fadeUp} initial="hidden" animate="visible">
              <Card>
                <CardHeader><CardTitle>Holders</CardTitle></CardHeader>
                <CardContent>
                  <EmptyState
                    title="Holder analysis"
                    description="Detailed holder distribution, whale tracking, and bubble map visualization are planned for a future update."
                  />
                </CardContent>
              </Card>
            </motion.div>
          </AnimatePresence>
        </TabsContent>

        {/* ── Trades ───────────────────────────────────────────────────── */}
        <TabsContent value="trades" className="mt-4">
          <AnimatePresence mode="wait">
            <motion.div key="trades" variants={fadeUp} initial="hidden" animate="visible">
              <Card>
                <CardHeader><CardTitle>Recent Trades</CardTitle></CardHeader>
                <CardContent>
                  <EmptyState
                    title="Trade feed"
                    description="Live and recent trade history, whale transaction alerts, and on-chain activity feed are planned for a future update."
                  />
                </CardContent>
              </Card>
            </motion.div>
          </AnimatePresence>
        </TabsContent>

        {/* ── Risk ─────────────────────────────────────────────────────── */}
        <TabsContent value="risk" className="mt-4 print:block">
          <AnimatePresence mode="wait">
            <motion.div key="risk" variants={fadeUp} initial="hidden" animate="visible" className="space-y-4">
              <Banner variant="warning">
                {RISK_DISCLAIMER}
              </Banner>

              {/* Score breakdown columns */}
              <Card>
                <CardHeader>
                  <CardTitle>Score Breakdown</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-3 gap-3 text-xs">
                    <div className="rounded-sm border border-gh-border-subtle bg-gh-surface p-3">
                      <div className="mb-1 font-semibold text-gh-text">Observed</div>
                      <div className="text-gh-muted">On-chain data directly read from the blockchain or DEX pair.</div>
                    </div>
                    <div className="rounded-sm border border-gh-border-subtle bg-gh-surface p-3">
                      <div className="mb-1 font-semibold text-gh-text">Calculated</div>
                      <div className="text-gh-muted">Derived by the scoring algorithm from observed data points.</div>
                    </div>
                    <div className="rounded-sm border border-gh-border-subtle bg-gh-surface p-3">
                      <div className="mb-1 font-semibold text-gh-text">Unknown</div>
                      <div className="text-gh-muted">Could not be determined from available data sources — not observed.</div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Token permissions */}
              <Card>
                <CardHeader><CardTitle>Token Permissions</CardTitle></CardHeader>
                <CardContent className="space-y-2">
                  <EvidenceRow
                    label="Mint authority"
                    value={riskDetails == null ? null : (riskDetails.mintAuthorityRevoked ? 'revoked' : 'active')}
                    severity={riskDetails == null ? 'unknown' : (riskDetails.mintAuthorityRevoked ? 'positive' : 'negative')}
                    source="Solana RPC"
                    sourceType="Observed"
                    explorerUrl={explorerAddressUrl(token.address, 'mainnet-beta')}
                    description="Whether the mint authority can create new tokens."
                  />
                  <EvidenceRow
                    label="Freeze authority"
                    value={riskDetails == null ? null : (riskDetails.freezeAuthorityRevoked ? 'revoked' : 'active')}
                    severity={riskDetails == null ? 'unknown' : (riskDetails.freezeAuthorityRevoked ? 'positive' : 'negative')}
                    source="Solana RPC"
                    sourceType="Observed"
                    explorerUrl={explorerAddressUrl(token.address, 'mainnet-beta')}
                    description="Whether token accounts can be frozen by the authority."
                  />
                  <EvidenceRow
                    label="Liquidity lock"
                    value={null}
                    severity="unknown"
                    source="DexScreener"
                    sourceType="Unknown"
                    description="LP lock status requires a dedicated escrow program query."
                  />
                  {token.top10HolderPercent != null && (
                    <EvidenceRow
                      label="Top-10 holder %"
                      value={`${fmt(token.top10HolderPercent, 1)}%`}
                      severity={
                        token.top10HolderPercent > 80 ? 'negative' :
                        token.top10HolderPercent > 60 ? 'warning' : 'positive'
                      }
                      source="DexScreener"
                      sourceType="Observed"
                      description="Percentage of supply held by the top 10 addresses."
                    />
                  )}
                </CardContent>
              </Card>

              {/* Red flags with provenance */}
              {token.redFlags && token.redFlags.length > 0 && (
                <Card>
                  <CardHeader><CardTitle>Findings</CardTitle></CardHeader>
                  <CardContent>
                    <Stagger className="space-y-2">
                      {token.redFlags.map((flag, i) => (
                        <StaggerItem key={i}>
                          <div className="flex items-start gap-3 rounded-sm border border-accent/20 bg-accent/5 px-3 py-2 text-sm">
                            <Badge variant="warning" size="sm">flag</Badge>
                            <div className="flex-1">
                              <span className="text-gh-text">{flag}</span>
                              <div className="mt-1 text-xs text-gh-muted">
                                Source: Deterministic red-flag scanner ·{' '}
                                <a
                                  href={explorerAddressUrl(token.address, 'mainnet-beta')}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-info hover:underline"
                                >
                                  Verify on Explorer
                                </a>
                              </div>
                            </div>
                          </div>
                        </StaggerItem>
                      ))}
                    </Stagger>
                  </CardContent>
                </Card>
              )}

              {(!token.redFlags || token.redFlags.length === 0) && riskDetails != null && (
                <Banner variant="info">
                  No automated red flags detected from available on-chain data. This does not indicate the token is free of risk — always do your own research.
                </Banner>
              )}

              {riskDetails == null && (
                <Banner variant="info">
                  Detailed risk data unavailable for this token. All permissions shown as &apos;Unknown — not observed&apos;.
                </Banner>
              )}
            </motion.div>
          </AnimatePresence>
        </TabsContent>

        {/* ── AI ───────────────────────────────────────────────────────── */}
        <TabsContent value="ai" className="mt-4">
          <AnimatePresence mode="wait">
            <motion.div key="ai" variants={fadeUp} initial="hidden" animate="visible" className="space-y-4">
              <Banner variant="info">
                {DISCLAIMER}
              </Banner>

              <TrialGate feature="ai.deep_research" resourceKey={address}>
                <AiPanel query={aiQuery} address={address} />
              </TrialGate>
            </motion.div>
          </AnimatePresence>
        </TabsContent>
      </Tabs>

      {/* ── Back link ─────────────────────────────────────────────────── */}
      <div className="print:hidden">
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

function CopyAddressButton({ address }: { address: string }) {
  const [copied, setCopied] = useState(false);
  const handleCopy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(address);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch { /* ignore */ }
  }, [address]);

  return (
    <button
      type="button"
      onClick={() => void handleCopy()}
      aria-label={copied ? 'Address copied' : 'Copy address'}
      className="rounded p-1 text-gh-muted transition-colors hover:bg-gh-card-hover hover:text-gh-text focus-visible:outline-2"
    >
      {copied ? <Check size={14} aria-hidden /> : <Copy size={14} aria-hidden />}
    </button>
  );
}

function EvidenceRow({
  label,
  value,
  severity,
  source,
  sourceType,
  explorerUrl,
  description,
}: {
  label: string;
  value: string | null;
  severity: 'positive' | 'negative' | 'warning' | 'unknown';
  source: string;
  sourceType: 'Observed' | 'Calculated' | 'Unknown';
  explorerUrl?: string;
  description?: string;
}) {
  const badgeVariant: Record<string, 'positive' | 'negative' | 'warning' | 'neutral'> = {
    positive: 'positive',
    negative: 'negative',
    warning: 'warning',
    unknown: 'neutral',
  };
  const displayValue = value ?? 'Unknown — not observed';

  return (
    <div className="rounded-sm border border-gh-border-subtle bg-gh-surface px-3 py-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-sm text-gh-muted">{label}</span>
          {description && (
            <span className="hidden text-xs text-gh-subtle sm:inline">— {description}</span>
          )}
        </div>
        <Badge variant={badgeVariant[severity]} size="sm">{displayValue}</Badge>
      </div>
      <div className="mt-1 flex flex-wrap items-center gap-2 text-[10px] text-gh-subtle">
        <Badge variant="neutral" size="sm">{sourceType}</Badge>
        <span>Source: {source}</span>
        {explorerUrl && (
          <a
            href={explorerUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-info hover:underline"
          >
            How to verify ↗
          </a>
        )}
      </div>
    </div>
  );
}

function AiPanel({
  query,
  address,
}: {
  query: ReturnType<typeof useQuery<AiAnalysisResponse, Error>>;
  address: string;
}) {
  if (query.isLoading) {
    return (
      <Card>
        <CardContent className="space-y-3 p-6">
          <Skeleton variant="line" />
          <Skeleton variant="line" width="80%" />
          <Skeleton variant="line" width="60%" />
        </CardContent>
      </Card>
    );
  }

  if (query.isError) {
    return (
      <ErrorState
        message="AI analysis unavailable. The model may be offline."
        onRetry={() => void query.refetch()}
      />
    );
  }

  if (!query.data) {
    return (
      <Card>
        <CardContent className="p-6 text-center text-sm text-gh-muted">
          Click the AI tab to load analysis for this token.
        </CardContent>
      </Card>
    );
  }

  const response = query.data;
  const explorerUrl = explorerAddressUrl(address, 'mainnet-beta');

  return (
    <Card>
      <CardHeader>
        <CardTitle>AI Analysis</CardTitle>
        <div className="flex flex-wrap items-center gap-2">
          <Badge
            variant={response.isModelGenerated ? 'info' : 'warning'}
            dot={response.isModelGenerated}
            size="sm"
          >
            {response.isModelGenerated ? 'Server AI' : 'Deterministic fallback — not AI-generated'}
          </Badge>
          <Badge variant={response.confidence === 'high' ? 'positive' : 'neutral'} size="sm">
            {response.confidence} confidence
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <Stagger className="space-y-3">
          {response.text.split(/\.(?:\s+|\n)/).filter(s => s.trim().length > 3).slice(0, 8).map((point, i) => (
            <StaggerItem key={i}>
              <p className="text-sm text-gh-text">{point.trim()}.</p>
            </StaggerItem>
          ))}
        </Stagger>

        {response.evidences.length > 0 && (
          <div>
            <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-gh-muted">Evidence Sources</div>
            <div className="rounded-md border border-gh-border-subtle">
              <table className="w-full text-xs">
                <tbody>
                  {response.evidences.map((ev, i) => (
                    <tr key={i} className="border-b border-gh-border-subtle last:border-0">
                      <td className="px-3 py-1.5 text-gh-muted">{ev.source}</td>
                      <td className="px-3 py-1.5 text-gh-text">
                        {new Date(ev.observedAt).toLocaleTimeString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {response.warnings.length > 0 && (
          <div className="space-y-1">
            {response.warnings.map((w, i) => (
              <p key={i} className="text-xs text-gh-muted italic">{w}</p>
            ))}
          </div>
        )}

        <div className="flex items-center justify-between gap-2 border-t border-gh-border-subtle pt-3">
          <a href={explorerUrl} target="_blank" rel="noopener noreferrer" className="text-xs text-info hover:underline">
            Verify on Explorer ↗
          </a>
          <CopyButton
            value={response.text}
            label="Copy analysis"
            copiedLabel="Copied"
            size="sm"
            variant="secondary"
          />
        </div>

        <p className="text-xs italic text-gh-muted">{DISCLAIMER}</p>
      </CardContent>
    </Card>
  );
}
