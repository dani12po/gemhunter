'use client';

import React from 'react';
import { useWallet } from '@solana/wallet-adapter-react';
import {
  PageHeader,
  Badge,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  Skeleton,
} from '@/components/ui';
import { PlanComparison } from '@/components/subscription/PlanComparison';
import { useEntitlement } from '@/hooks/useEntitlement';
import { SUBSCRIPTION_CONTENT as C } from '@/content/subscription';
import { AI_DAILY_QUOTAS, MCP_DAILY_QUOTAS } from '@/lib/quota-limits';

function formatTs(tsSeconds: number): string {
  if (!tsSeconds) return '—';
  return new Date(tsSeconds * 1000).toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function SubscriptionPage() {
  const { publicKey } = useWallet();
  const entitlement = useEntitlement();
  const connected = publicKey !== null;
  const walletDisplay = publicKey
    ? `${publicKey.toBase58().slice(0, 6)}…${publicKey.toBase58().slice(-4)}`
    : null;

  const planQuota = AI_DAILY_QUOTAS[entitlement.plan] ?? AI_DAILY_QUOTAS.free;
  const mcpQuota = MCP_DAILY_QUOTAS[entitlement.plan] ?? MCP_DAILY_QUOTAS.free;

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <PageHeader title={C.appTitle} subtitle={C.appSubtitle} />

      {/* Current plan panel */}
      <Card>
        <CardHeader>
          <CardTitle>{C.currentPlan}</CardTitle>
        </CardHeader>
        <CardContent>
          {!connected ? (
            <EmptyState title="Connect your wallet to view your subscription" />
          ) : entitlement.loading ? (
            <div className="space-y-2">
              <Skeleton variant="line" width="200px" />
              <Skeleton variant="line" width="140px" />
            </div>
          ) : (
            <div className="flex flex-wrap gap-x-10 gap-y-4">
              <div>
                <div className="mb-1 text-xs text-gh-muted">{C.wallet}</div>
                <code className="font-mono text-sm text-gh-text">{walletDisplay}</code>
              </div>
              <div>
                <div className="mb-1 text-xs text-gh-muted">{C.currentPlan}</div>
                <Badge variant="accent" size="md">
                  {entitlement.plan}
                </Badge>
              </div>
              <div>
                <div className="mb-1 text-xs text-gh-muted">{C.expires}</div>
                <div className="text-sm">
                  {entitlement.expiryTs > 0 ? formatTs(entitlement.expiryTs) : C.freeForever}
                </div>
              </div>
              <div>
                <div className="mb-1 text-xs text-gh-muted">{C.status}</div>
                {entitlement.error ? (
                  <span className="text-sm text-negative">{C.statusUnverified}</span>
                ) : (
                  <span className="text-sm text-gh-muted">{C.statusMock}</span>
                )}
              </div>
              <div>
                <div className="mb-1 text-xs text-gh-muted">{C.aiPerDay}</div>
                <div className="font-mono text-sm tabular-nums">{planQuota}</div>
              </div>
              <div>
                <div className="mb-1 text-xs text-gh-muted">{C.mcpPerDay}</div>
                <div className="font-mono text-sm tabular-nums">{mcpQuota}</div>
              </div>
            </div>
          )}
          {entitlement.error && (
            <p className="mt-3 text-xs text-gh-muted">{entitlement.error}</p>
          )}
        </CardContent>
      </Card>

      {/* Shared plan cards + comparison (mock-safe) */}
      <PlanComparison variant="app" currentPlan={entitlement.plan} />
    </div>
  );
}
