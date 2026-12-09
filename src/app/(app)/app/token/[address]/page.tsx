'use client';

import { use } from 'react';
import Link from 'next/link';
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
} from '@/components/ui';
import { ScoreBreakdown } from '@/components/intelligence/ScoreBreakdown';
import type { TokenData } from '@/lib/types';

// ── API response shapes ──────────────────────────────────────────────────────

interface TokenDetailResponse {
  token: TokenData;
  marketData: Record<string, unknown>;
  updatedAt: number;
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
  // show significant digits for tiny prices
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

  return (
    <div className="space-y-6">
      {/* ── Header ─────────────────────────────────────────────────────── */}
      <div className="flex flex-wrap items-start gap-4">
        <TokenAvatar src={token.imageUrl || undefined} symbol={token.simbol} size={48} />
        <div className="flex-1 min-w-0">
          <PageHeader
            title={`${token.simbol} — ${token.nama}`}
            subtitle={`Token detail on Solana`}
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
          {updatedAt > 0 && (
            <StaleDataBadge timestamp={updatedAt} />
          )}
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

      {/* ── Score breakdown ─────────────────────────────────────────────── */}
      <ScoreBreakdown token={token} />

      {/* ── Risk report ─────────────────────────────────────────────────── */}
      <Card>
        <CardHeader>
          <CardTitle>Risk Indicators</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <Banner variant="warning">
            Risk indicators are heuristic signals derived from on-chain data. They are not
            investment advice. &apos;Unknown&apos; means the data could not be determined — it does
            not mean safe.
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

          {/* No findings */}
          {(!token.redFlags || token.redFlags.length === 0) && riskDetails != null && (
            <p className="text-sm text-gh-muted">
              No automated red flags detected. This does not indicate the token is safe — always
              do your own research.
            </p>
          )}

          {/* No risk data */}
          {riskDetails == null && (
            <p className="text-sm text-gh-muted">
              Detailed risk data unavailable for this token.
            </p>
          )}
        </CardContent>
      </Card>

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
