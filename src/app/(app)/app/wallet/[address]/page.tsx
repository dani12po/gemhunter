'use client';

import { use } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  PageHeader,
  Banner,
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  Skeleton,
  EmptyState,
  ErrorState,
  AddressChip,
  NetworkPill,
  StaleDataBadge,
  Badge,
} from '@/components/ui';
import { AnimatedNumber } from '@/components/motion/AnimatedNumber';
import { Stagger, StaggerItem } from '@/components/motion/Stagger';
import { detectAddressNamespace } from '@/lib/chain/detectAddress';
import type { DataProvenance } from '@/lib/domain/provenance';

// ── API shapes ────────────────────────────────────────────────────────────────

interface TokenBalance {
  mint: string;
  amountRaw: string;
  decimals: number;
  amount: string;
}

interface WalletResponse {
  nativeBalance: {
    lamports: string;
    sol: string;
  };
  tokenBalances: TokenBalance[];
  provenance: DataProvenance;
  chain: string;
  address: string;
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function fmtAmount(amount: string): string {
  const n = parseFloat(amount);
  if (!Number.isFinite(n)) return '—';
  if (n === 0) return '0';
  if (n < 0.000001) return n.toExponential(4);
  return n.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 6 });
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default function WalletDetailPage({ params }: { params: Promise<{ address: string }> }) {
  const { address } = use(params);

  // Check namespace before even fetching
  const namespace = detectAddressNamespace(address ?? '');

  const query = useQuery<WalletResponse, Error>({
    queryKey: ['wallet-detail', address],
    queryFn: async () => {
      const res = await fetch(`/api/wallet/${address}`);
      if (res.status === 422) {
        const body = (await res.json()) as { error?: { message?: string } };
        throw new Error(body.error?.message ?? 'CHAIN_NOT_SUPPORTED');
      }
      if (res.status === 400) {
        throw new Error('INVALID_ADDRESS');
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.json() as Promise<WalletResponse>;
    },
    enabled: namespace === 'solana',
    retry: 1,
    staleTime: 20_000,
    refetchInterval: 60_000,
  });

  // ── EVM / unknown address ────────────────────────────────────────────────
  if (namespace === 'evm' || namespace === 'unknown') {
    return (
      <div className="space-y-4">
        <PageHeader title="Wallet" subtitle="On-chain wallet balances" />
        <Banner variant="warning">
          Only Solana wallets are supported. EVM and other chain wallets are not yet available.
        </Banner>
      </div>
    );
  }

  // ── Loading ──────────────────────────────────────────────────────────────
  if (query.isLoading) {
    return (
      <div className="space-y-6">
        <PageHeader title="Wallet" subtitle="Loading wallet data…" />
        <Card>
          <CardContent className="space-y-3 p-6">
            <Skeleton variant="rect" className="h-10 w-2/3" />
            <Skeleton variant="rect" className="h-8 w-1/3" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="space-y-2 p-4">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} variant="line" />
            ))}
          </CardContent>
        </Card>
      </div>
    );
  }

  // ── Error ────────────────────────────────────────────────────────────────
  if (query.isError) {
    const msg = query.error.message;
    if (msg === 'INVALID_ADDRESS') {
      return (
        <div className="space-y-4">
          <PageHeader title="Wallet" />
          <Banner variant="warning">
            Invalid address format. Please provide a valid Solana base58 wallet address.
          </Banner>
        </div>
      );
    }
    return (
      <div className="space-y-4">
        <PageHeader title="Wallet" />
        <ErrorState
          message="Failed to load wallet data. The RPC endpoint may be temporarily unavailable."
          onRetry={() => void query.refetch()}
        />
      </div>
    );
  }

  if (!query.data) return null;

  const { nativeBalance, tokenBalances, provenance } = query.data;
  const solNum = parseFloat(nativeBalance.sol);
  const hasTokens = tokenBalances.length > 0;

  return (
    <div className="space-y-6">
      {/* ── Header ─────────────────────────────────────────────────────── */}
      <div className="flex flex-wrap items-start gap-3">
        <div className="flex-1 min-w-0">
          <PageHeader
            title="Wallet"
            subtitle="On-chain Solana wallet balances"
          />
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <NetworkPill network="mainnet-beta" />
            <AddressChip address={address} />
          </div>
        </div>
      </div>

      {/* ── Freshness bar ───────────────────────────────────────────────── */}
      <div className="flex items-center gap-2 text-xs text-gh-muted">
        <span>Source: {provenance.sourceName}</span>
        <span>·</span>
        <StaleDataBadge timestamp={provenance.fetchedAt} />
      </div>

      {/* ── SOL balance ────────────────────────────────────────────────── */}
      <Card>
        <CardHeader>
          <CardTitle>Native Balance</CardTitle>
        </CardHeader>
        <CardContent>
          {solNum === 0 ? (
            <EmptyState
              title="No SOL balance"
              description="This wallet holds 0 SOL or the balance could not be determined."
            />
          ) : (
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-bold font-mono tabular-nums text-gh-text">
                <AnimatedNumber
                  value={solNum}
                  format={(n) => n.toLocaleString('en-US', { minimumFractionDigits: 4, maximumFractionDigits: 9 })}
                  flash
                />
              </span>
              <span className="text-sm text-gh-muted">SOL</span>
            </div>
          )}
        </CardContent>
      </Card>

      {/* ── SPL token holdings ──────────────────────────────────────────── */}
      <Card>
        <CardHeader>
          <CardTitle>SPL Token Holdings</CardTitle>
          <span className="text-xs text-gh-muted">{tokenBalances.length} token(s)</span>
        </CardHeader>
        <CardContent className="p-0">
          {!hasTokens ? (
            <EmptyState
              title="No SPL tokens"
              description="This wallet holds no SPL tokens, or all balances are zero."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gh-border-subtle">
                    <th className="px-4 py-2 text-left text-xs font-semibold uppercase tracking-wider text-gh-muted">
                      Mint
                    </th>
                    <th className="px-4 py-2 text-right text-xs font-semibold uppercase tracking-wider text-gh-muted">
                      Balance
                    </th>
                    <th className="px-4 py-2 text-right text-xs font-semibold uppercase tracking-wider text-gh-muted">
                      Decimals
                    </th>
                  </tr>
                </thead>
                <Stagger as="tbody">
                  {tokenBalances.map((tb) => (
                    <StaggerItem
                      key={tb.mint}
                      as="tr"
                      className="border-b border-gh-border-subtle last:border-0 hover:bg-gh-card-hover"
                    >
                      <td className="px-4 py-2">
                        <AddressChip address={tb.mint} />
                      </td>
                      <td className="px-4 py-2 text-right font-mono tabular-nums text-gh-text">
                        {fmtAmount(tb.amount)}
                      </td>
                      <td className="px-4 py-2 text-right">
                        <Badge variant="neutral" size="sm">{tb.decimals}</Badge>
                      </td>
                    </StaggerItem>
                  ))}
                </Stagger>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* ── Disclaimer ──────────────────────────────────────────────────── */}
      <Banner variant="info">
        Wallet data reflects on-chain balances at the time of the last fetch. Historical activity
        and portfolio value are not available. Market value estimates are not shown — use a
        dedicated portfolio tool for valuation.
      </Banner>
    </div>
  );
}
