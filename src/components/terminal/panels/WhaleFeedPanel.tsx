'use client';

/**
 * WhaleFeedPanel — recent large transactions for the focused token.
 * Data: /api/terminal/whales?address= (60 s cached, rate-limited).
 * Required footer: "RPC signatures only — partial history"
 *
 * P06: gated with TrialGate feature='terminal.whale_feed'.
 */

import * as React from 'react';
import { ArrowDownRight, ArrowUpRight, ExternalLink } from 'lucide-react';
import { TerminalPanel } from '../TerminalPanel';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { Skeleton } from '@/components/ui/Skeleton';
import { useTerminal } from '../context';
import { useTerminalPoll } from '@/hooks/useTerminalPoll';
import { explorerTxUrl } from '@/lib/explorer';
import type { SupportedNetwork } from '@/lib/network/defaults';
import { cn } from '@/lib/cn';
import { TrialGate } from '@/components/entitlements/TrialGate';

interface WhaleTxResponseData {
  transactions: Array<{
    signature: string;
    blockTime: number | null;
    direction: 'in' | 'out';
    amountUi: string;
    amountUsd: number | null;
    large: boolean;
    error: boolean;
  }>;
  partial: true;
  note?: string;
}

interface WhalesResponse {
  data: WhaleTxResponseData;
  updatedAt: number;
  source: string;
}

function timeAgoShort(ts: number | null): string {
  if (!ts) return '—';
  const s = Math.max(0, Math.floor(Date.now() / 1000 - ts));
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}

function fmtUsd(n: number | null): string {
  if (n == null || !Number.isFinite(n)) return '—';
  if (n >= 1_000) return `$${(n / 1_000).toFixed(1)}K`;
  return `$${n.toFixed(2)}`;
}

export function WhaleFeedPanel() {
  const [expanded, setExpanded] = React.useState(false);
  const { selectedToken } = useTerminal();
  const address = selectedToken?.address ?? '';
  // Explorer links default to mainnet-beta; devnet detection is not reliable
  // for read-only token data, and RPC here targets the configured endpoint.
  const explorerNetwork: SupportedNetwork = 'mainnet-beta';

  const { data, isLoading, isError, refetch, paused, setPaused } = useTerminalPoll<WhalesResponse>({
    taskKey: `terminal:whales:${address}`,
    queryKey: ['terminal:whales', address],
    url: `/api/terminal/whales?address=${encodeURIComponent(address)}`,
    intervalMs: 60_000,
    enabled: address !== '',
  });

  const txs = data?.data.transactions ?? [];
  const updatedAt = data?.updatedAt ?? 0;

  return (
    <TrialGate feature="terminal.whale_feed" resourceKey={address || 'global'}>
      <TerminalPanel
        title="Large Transactions"
        source="Solana RPC getSignaturesForAddress"
        updatedAt={address ? updatedAt : 0}
        paused={address ? paused : false}
        onTogglePause={() => address && setPaused(!paused)}
        onRefresh={() => void refetch()}
        expanded={expanded}
        onToggleExpand={() => setExpanded((e) => !e)}
      >
      {!address && (
        <EmptyState
          title="No token selected"
          description="Select a token to see its recent large transactions."
        />
      )}

      {address && isLoading && (
        <div className="space-y-2 p-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-8" />
          ))}
        </div>
      )}

      {address && isError && (
        <div className="p-3">
          <ErrorState message="Whale feed unavailable" onRetry={() => void refetch()} />
        </div>
      )}

      {address && data && txs.length === 0 && (
        <EmptyState
          title="No recent mint activity"
          description={data.data.note ?? 'No recent transactions involving this token were found in the signature window.'}
        />
      )}

      {address && txs.length > 0 && (
        <div className="divide-y divide-gh-border-subtle">
          {txs.map((tx) => (
            <div key={tx.signature} className="flex items-center gap-2 px-3 py-2 text-xs">
              {tx.direction === 'in' ? (
                <ArrowUpRight size={13} className="flex-shrink-0 text-positive" />
              ) : (
                <ArrowDownRight size={13} className="flex-shrink-0 text-negative" />
              )}
              <div className="min-w-0 flex-1">
                <div className="font-mono">
                  <span className={cn('font-semibold', tx.direction === 'in' ? 'text-positive' : 'text-negative')}>
                    {tx.direction === 'in' ? 'BUY' : 'SELL'}
                  </span>{' '}
                  <span className="text-gh-text">{tx.amountUi}</span>
                  {tx.amountUsd != null && (
                    <span className="text-gh-muted"> ≈ {fmtUsd(tx.amountUsd)}</span>
                  )}
                  {tx.large && <span className="text-gh-amber"> · large</span>}
                </div>
                <div className="text-[10px] text-gh-subtle">{timeAgoShort(tx.blockTime)}</div>
              </div>
              <a
                href={explorerTxUrl(tx.signature, explorerNetwork)}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded p-1 text-gh-subtle hover:text-gh-text"
                aria-label="View transaction on Solana Explorer"
              >
                <ExternalLink size={12} />
              </a>
            </div>
          ))}
        </div>
      )}

      {/* Required footer */}
      <div className="mt-auto border-t border-gh-border-subtle px-3 py-2 text-[10px] text-gh-subtle">
        RPC signatures only — partial history
      </div>
      </TerminalPanel>
    </TrialGate>
  );
}
