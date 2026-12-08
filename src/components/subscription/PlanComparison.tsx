'use client';
/**
 * PlanComparison — the single plan-card + comparison-table component shared by
 * /pricing (marketing) and /app/subscription (app adds current-plan status).
 *
 * Honesty (SUBSCRIPTION.md "Current status — MOCK"): the on-chain program is
 * not deployed, so `paymentsEnabled` stays false and every paid-plan subscribe
 * control is disabled with a visible reason. There is no simulated payment
 * flow anywhere in this component.
 */
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Check, Minus } from 'lucide-react';
import { Badge, Banner, Button, Card, CardContent, ErrorState, Skeleton } from '@/components/ui';
import {
  SUBSCRIPTION_CONTENT as C,
  buildPlanFeatureMatrix,
  type PlanFeatureRow,
  type PlanId,
} from '@/content/subscription';
import type { PlanDefinition } from '@/lib/subscription/types';
import type { SubscriptionPlan } from '@/lib/chain/types';
import { AI_DAILY_QUOTAS, MCP_DAILY_QUOTAS } from '@/lib/quota-limits';

export interface PlanComparisonProps {
  variant: 'marketing' | 'app';
  currentPlan?: SubscriptionPlan;
  /** Only true once the on-chain billing program is deployed (R3: no fake flows). */
  paymentsEnabled?: boolean;
}

const PLAN_ORDER: PlanId[] = ['free', 'starter', 'pro', 'elite'];

function PlanPrice({ plan }: { plan: PlanDefinition }) {
  if (plan.id === 'free') return <span className="text-2xl font-bold">{C.freeForever}</span>;
  return (
    <span className="text-2xl font-bold text-gh-text">
      ${plan.priceUsd}
      <span className="ml-1 text-xs font-normal text-gh-muted">
        {plan.periodDays === 7 ? C.perWeek : C.perMonth}
      </span>
    </span>
  );
}

function PlanFeatureCard({
  plan,
  isCurrent,
  paymentsEnabled,
  variant,
}: {
  plan: PlanDefinition;
  isCurrent: boolean;
  paymentsEnabled: boolean;
  variant: 'marketing' | 'app';
}) {
  const isFree = plan.id === 'free';
  return (
    <Card
      className={`relative flex h-full flex-col p-6 ${
        plan.isPopular ? 'border-accent/40' : ''
      } ${isCurrent ? 'border-accent' : ''}`}
    >
      {plan.isPopular && (
        <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-accent px-3 py-0.5 text-xs font-semibold text-gh-bg">
          {C.popularLabel}
        </span>
      )}

      <div className="mb-4">
        <div className="mb-1 flex items-center gap-2">
          <h2 className="text-base font-semibold text-gh-text">{plan.displayName}</h2>
          {isCurrent && (
            <Badge variant="accent" size="sm">
              {C.currentPlanLabel}
            </Badge>
          )}
          {!isFree && !paymentsEnabled && (
            <Badge variant="neutral" size="sm">
              {C.comingSoonLabel}
            </Badge>
          )}
        </div>
        <p className="text-xs text-gh-muted">{plan.description}</p>
        {plan.note && <p className="mt-1 text-xs italic text-gh-muted">{plan.note}</p>}
      </div>

      <div className="mb-4">
        <PlanPrice plan={plan} />
      </div>

      <ul className="mb-6 flex-1 space-y-2.5">
        {plan.features.map((f) => (
          <li key={f} className="flex items-start gap-2 text-sm text-gh-muted">
            <Check
              size={14}
              strokeWidth={2}
              aria-label={C.featureIncluded}
              className="mt-0.5 shrink-0 text-positive"
            />
            <span>{f}</span>
          </li>
        ))}
      </ul>

      {isFree ? (
        variant === 'marketing' ? (
          <Link
            href="/app/scanner"
            className="inline-flex h-10 items-center justify-center rounded-md border border-accent-dim bg-accent px-4 text-sm font-semibold text-gh-bg transition-colors hover:bg-accent-dim"
          >
            Start free
          </Link>
        ) : (
          <p className="text-center text-xs text-gh-muted">
            {isCurrent ? C.currentPlanLabel : 'No payment required'}
          </p>
        )
      ) : (
        <Button
          variant="secondary"
          disabled={!paymentsEnabled}
          title={paymentsEnabled ? undefined : C.subscribeDisabledReason}
          className="w-full"
        >
          {paymentsEnabled
            ? `Subscribe — $${plan.priceUsd}`
            : `Subscribe — unavailable`}
        </Button>
      )}
      {!isFree && !paymentsEnabled && (
        <p className="mt-2 text-center text-xs text-gh-muted">{C.subscribeDisabledReason}</p>
      )}
    </Card>
  );
}

export function PlanComparison({
  variant,
  currentPlan = 'free',
  paymentsEnabled = false,
}: PlanComparisonProps) {
  const [plans, setPlans] = useState<PlanDefinition[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/subscription/plans')
      .then((r) => r.json())
      .then((data: { plans?: PlanDefinition[] }) => {
        if (Array.isArray(data.plans) && data.plans.length > 0) setPlans(data.plans);
        else setError('Failed to load plan definitions');
      })
      .catch(() => setError('Failed to load plan definitions'));
  }, []);

  const matrix: PlanFeatureRow[] = buildPlanFeatureMatrix(
    AI_DAILY_QUOTAS as unknown as Record<PlanId, number>,
    MCP_DAILY_QUOTAS as unknown as Record<PlanId, number>,
  );

  const orderedPlans = plans
    ? PLAN_ORDER.map((id) => plans.find((p) => p.id === id)).filter(
        (p): p is PlanDefinition => Boolean(p),
      )
    : [];

  return (
    <div className="space-y-10">
      {!paymentsEnabled && (
        <Banner variant="warning">
          <div>
            <p className="text-sm font-medium text-gh-text">{C.mockBannerTitle}</p>
            <p className="mt-1 text-sm text-gh-muted">{C.mockBannerBody}</p>
          </div>
        </Banner>
      )}

      {/* Plan cards */}
      {error ? (
        <ErrorState message={error} />
      ) : !plans ? (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <Card key={i} className="h-72 p-6">
              <Skeleton variant="line" className="mb-4 w-1/2" />
              <Skeleton variant="line" className="mb-4 w-2/3" />
              <Skeleton variant="line" className="mb-2" />
              <Skeleton variant="line" className="mb-2 w-5/6" />
              <Skeleton variant="line" className="w-4/6" />
            </Card>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {orderedPlans.map((plan) => (
            <PlanFeatureCard
              key={plan.id}
              plan={plan}
              isCurrent={plan.id === currentPlan}
              paymentsEnabled={paymentsEnabled}
              variant={variant}
            />
          ))}
        </div>
      )}

      {/* Comparison table */}
      <section aria-labelledby="plan-comparison-heading">
        <h2
          id="plan-comparison-heading"
          className="mb-6 text-xl font-bold text-gh-text"
        >
          {C.comparisonTitle}
        </h2>
        <div className="overflow-x-auto rounded-lg border border-gh-border-subtle">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gh-border-subtle bg-gh-surface text-left">
                <th className="px-4 py-3 font-medium text-gh-muted">{C.featureColumn}</th>
                {orderedPlans.map((p) => (
                  <th key={p.id} className="px-4 py-3 font-medium text-gh-muted">
                    {p.displayName}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {matrix.map((row) => (
                <tr
                  key={row.label}
                  className="border-b border-gh-border-subtle last:border-0 hover:bg-gh-card-hover"
                >
                  <td className="px-4 py-3 text-gh-muted">{row.label}</td>
                  {row.values.map((v, i) => (
                    <td key={i} className="px-4 py-3 text-gh-text">
                      {v === 'no' ? (
                        <span className="flex items-center gap-1.5">
                          <Minus
                            size={14}
                            aria-label={C.featureNotIncluded}
                            className="text-gh-subtle"
                          />
                          <span className="text-gh-muted">{C.featureNotIncluded}</span>
                        </span>
                      ) : v === 'yes' ? (
                        <span className="flex items-center gap-1.5">
                          <Check size={14} aria-label={C.featureIncluded} className="text-positive" />
                          <span>{C.featureIncluded}</span>
                        </span>
                      ) : (
                        <span className="font-mono tabular-nums">{v}</span>
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <p className="text-xs text-gh-muted">{C.footerNote}</p>
    </div>
  );
}
