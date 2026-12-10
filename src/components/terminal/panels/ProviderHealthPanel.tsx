'use client';

/**
 * ProviderHealthPanel — live provider status from /api/health
 * (src/lib/providers/status.ts, in-memory circuit state).
 */

import * as React from 'react';
import { TerminalPanel } from '../TerminalPanel';
import { Skeleton } from '@/components/ui/Skeleton';
import { ErrorState } from '@/components/ui/ErrorState';
import { useTerminalPoll } from '@/hooks/useTerminalPoll';
import { cn } from '@/lib/cn';

interface ProviderHealthEntry {
  providerId: string;
  status: 'healthy' | 'degraded' | 'down' | 'unknown';
  lastCheckedAt: number;
  lastSuccessAt?: number;
  errorMessage?: string;
  estimatedCostClass: 'free' | 'low' | 'medium' | 'high' | 'unknown';
}

interface HealthResponse {
  status: string;
  version: string;
  uptime: number;
  deps: { rpc: boolean; redis: boolean | null; ollama: boolean | null };
  providers: ProviderHealthEntry[];
}

function statusColor(status: ProviderHealthEntry['status']): string {
  switch (status) {
    case 'healthy':
      return 'bg-positive';
    case 'degraded':
      return 'bg-gh-amber';
    case 'down':
      return 'bg-negative';
    default:
      return 'bg-gh-muted';
  }
}

export function ProviderHealthPanel() {
  const [expanded, setExpanded] = React.useState(false);

  const { data, isLoading, isError, refetch, paused, setPaused } = useTerminalPoll<HealthResponse>({
    taskKey: 'terminal:health',
    queryKey: ['terminal:health'],
    url: '/api/health',
    intervalMs: 30_000,
  });

  const providers = React.useMemo(() => data?.providers ?? [], [data]);
  const errorCounts = React.useMemo(() => {
    // Circuit breaker state exposes lastError, not raw counts — show error presence
    return new Map(providers.map((p) => [p.providerId, p.errorMessage != null]));
  }, [providers]);

  return (
    <TerminalPanel
      title="Provider Health"
      source="In-memory circuit state"
      updatedAt={data ? Date.now() : 0}
      paused={paused}
      onTogglePause={() => setPaused(!paused)}
      onRefresh={() => void refetch()}
      expanded={expanded}
      onToggleExpand={() => setExpanded((e) => !e)}
    >
      {isLoading && !data && (
        <div className="space-y-2 p-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-5" />
          ))}
        </div>
      )}

      {isError && (
        <div className="p-3">
          <ErrorState message="Health endpoint unavailable" onRetry={() => void refetch()} />
        </div>
      )}

      {data && (
        <div className="divide-y divide-gh-border-subtle text-xs">
          {providers.map((p) => (
            <div key={p.providerId} className="px-3 py-2">
              <div className="flex items-center gap-2">
                <span
                  className={cn('h-2 w-2 rounded-full flex-shrink-0', statusColor(p.status))}
                  aria-label={`status: ${p.status}`}
                />
                <span className="flex-1 truncate font-mono text-gh-text">{p.providerId}</span>
                <span
                  className={cn(
                    'text-[10px] uppercase',
                    p.status === 'down' ? 'text-negative' : p.status === 'degraded' ? 'text-gh-amber' : 'text-gh-subtle',
                  )}
                >
                  {p.status}
                </span>
              </div>
              <div className="mt-0.5 flex items-center gap-2 text-[10px] text-gh-subtle">
                <span>
                  {p.lastSuccessAt
                    ? `Last success ${new Date(p.lastSuccessAt).toLocaleTimeString()}`
                    : 'No success recorded'}
                </span>
                {errorCounts.get(p.providerId) && (
                  <span className="text-negative">· errors present</span>
                )}
              </div>
              {p.errorMessage && (
                <div className="mt-0.5 truncate text-[10px] text-negative" title={p.errorMessage}>
                  {p.errorMessage}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {data && (
        <div className="border-t border-gh-border-subtle px-3 py-2 text-[10px] text-gh-subtle">
          Ephemeral view — resets on server restart. No 24/7 monitoring.
        </div>
      )}
    </TerminalPanel>
  );
}
