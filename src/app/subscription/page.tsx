'use client';

import React, { useState, useEffect } from 'react';
import { useWallet } from '@solana/wallet-adapter-react';
import { GemButton, Modal, Skeleton, ErrorState, EmptyState } from '@/components/ui';
import { useEntitlement } from '@/hooks/useEntitlement';
import type { PlanDefinition } from '@/lib/subscription/types';
import type { SubscriptionPlan } from '@/lib/chain/types';

// ─── Helpers ──────────────────────────────────────────────────────────────────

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

function truncateWallet(addr: string): string {
  if (addr.length <= 12) return addr;
  return `${addr.slice(0, 6)}…${addr.slice(-4)}`;
}

function addDays(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

// ─── TransactionPreview modal ─────────────────────────────────────────────────

interface TxPreviewState {
  plan: PlanDefinition;
}

function TransactionPreviewModal({
  preview,
  onClose,
}: {
  preview: TxPreviewState | null;
  onClose: () => void;
}) {
  if (!preview) return null;
  const { plan } = preview;
  const expiryDate = plan.periodDays > 0 ? addDays(plan.periodDays) : '—';

  return (
    <Modal open={!!preview} onClose={onClose} title="Transaction Preview">
      <div style={{ fontSize: 13, color: 'var(--gem-text)', lineHeight: 1.7 }}>
        <div style={{ marginBottom: 12 }}>
          <div
            style={{
              color: 'var(--gem-muted)',
              fontSize: 11,
              fontWeight: 700,
              textTransform: 'uppercase',
              letterSpacing: 1,
              marginBottom: 4,
            }}
          >
            Plan
          </div>
          <div style={{ fontWeight: 700 }}>{plan.displayName}</div>
        </div>

        <div style={{ marginBottom: 12 }}>
          <div
            style={{
              color: 'var(--gem-muted)',
              fontSize: 11,
              fontWeight: 700,
              textTransform: 'uppercase',
              letterSpacing: 1,
              marginBottom: 4,
            }}
          >
            Amount
          </div>
          <div style={{ fontWeight: 700, fontSize: 15 }}>${plan.priceUsd} USDC</div>
        </div>

        <div style={{ marginBottom: 12 }}>
          <div
            style={{
              color: 'var(--gem-muted)',
              fontSize: 11,
              fontWeight: 700,
              textTransform: 'uppercase',
              letterSpacing: 1,
              marginBottom: 4,
            }}
          >
            Chain
          </div>
          <div>Solana mainnet</div>
        </div>

        <div style={{ marginBottom: 12 }}>
          <div
            style={{
              color: 'var(--gem-muted)',
              fontSize: 11,
              fontWeight: 700,
              textTransform: 'uppercase',
              letterSpacing: 1,
              marginBottom: 4,
            }}
          >
            Access expires
          </div>
          <div>{expiryDate}</div>
        </div>

        <div style={{ marginBottom: 12 }}>
          <div
            style={{
              color: 'var(--gem-muted)',
              fontSize: 11,
              fontWeight: 700,
              textTransform: 'uppercase',
              letterSpacing: 1,
              marginBottom: 4,
            }}
          >
            Gas estimate
          </div>
          <div>~0.000005 SOL</div>
        </div>

        {plan.id === 'starter' && (
          <div
            style={{
              background: 'var(--gem-bg)',
              border: '1px solid var(--gem-border)',
              borderLeft: '3px solid var(--gem-amber)',
              borderRadius: 4,
              padding: '8px 12px',
              marginBottom: 12,
              fontSize: 12,
              color: 'var(--gem-amber)',
            }}
          >
            This is a 7-day access pass for $4.99. Access expires on {expiryDate}. No automatic
            renewal. You must repurchase to continue access.
          </div>
        )}

        <div
          style={{
            background: 'var(--gem-bg)',
            border: '1px solid var(--gem-border)',
            borderRadius: 4,
            padding: '8px 12px',
            marginBottom: 16,
            fontSize: 11,
            color: 'var(--gem-muted)',
            fontStyle: 'italic',
          }}
        >
          Not financial advice. All fees displayed before signing. On-chain payments are final — no
          refunds.
        </div>

        {/* TODO: actual transaction signing not implemented — program not yet deployed to mainnet */}
        <div
          style={{
            background: 'var(--gem-card)',
            border: '1px solid var(--gem-border)',
            borderRadius: 4,
            padding: '10px 14px',
            marginBottom: 16,
            fontSize: 12,
            color: 'var(--gem-muted)',
            textAlign: 'center',
          }}
        >
          ⚠ Payment coming soon — the subscription program is not yet deployed to mainnet. No
          transaction will be sent.
        </div>

        <GemButton variant="default" onClick={onClose} className="w-full">
          Close
        </GemButton>
      </div>
    </Modal>
  );
}

// ─── Plan card ────────────────────────────────────────────────────────────────

function PlanCard({
  plan,
  currentPlan,
  walletConnected,
  onSubscribe,
}: {
  plan: PlanDefinition;
  currentPlan: SubscriptionPlan;
  walletConnected: boolean;
  onSubscribe: (plan: PlanDefinition) => void;
}) {
  const isCurrent = plan.id === currentPlan;
  const isFree = plan.id === 'free';

  return (
    <div
      style={{
        background: plan.isPopular ? 'var(--gem-card-hover)' : 'var(--gem-card)',
        border: `1px solid ${isCurrent ? 'var(--gem-amber)' : plan.isPopular ? 'var(--gem-blue)' : 'var(--gem-border)'}`,
        borderRadius: 6,
        padding: 20,
        display: 'flex',
        flexDirection: 'column',
        gap: 12,
        position: 'relative',
      }}
    >
      {plan.isPopular && (
        <div
          style={{
            position: 'absolute',
            top: -11,
            left: '50%',
            transform: 'translateX(-50%)',
            background: 'var(--gem-blue)',
            color: '#fff',
            fontSize: 10,
            fontWeight: 700,
            padding: '2px 10px',
            borderRadius: 10,
            letterSpacing: 1,
            textTransform: 'uppercase',
            whiteSpace: 'nowrap',
          }}
        >
          Popular
        </div>
      )}

      {/* Plan name and price */}
      <div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
          <span style={{ fontWeight: 700, fontSize: 15, color: 'var(--gem-text)' }}>
            {plan.displayName}
          </span>
          {isCurrent && (
            <span
              style={{
                background: 'var(--gem-amber)',
                color: '#000',
                fontSize: 10,
                fontWeight: 700,
                padding: '1px 7px',
                borderRadius: 10,
              }}
            >
              Current plan
            </span>
          )}
        </div>
        <div style={{ fontSize: 20, fontWeight: 700, color: 'var(--gem-text)' }}>
          {plan.priceUsd === '0' ? 'Free' : `$${plan.priceUsd}`}
          {plan.periodDays > 0 && (
            <span
              style={{ fontSize: 12, fontWeight: 400, color: 'var(--gem-muted)', marginLeft: 4 }}
            >
              / {plan.periodDays === 7 ? '7-day pass' : '30 days'}
            </span>
          )}
        </div>
        {plan.note && (
          <div style={{ fontSize: 11, color: 'var(--gem-amber)', marginTop: 4 }}>{plan.note}</div>
        )}
      </div>

      {/* Features */}
      <ul
        style={{
          listStyle: 'none',
          margin: 0,
          padding: 0,
          display: 'flex',
          flexDirection: 'column',
          gap: 5,
        }}
      >
        {plan.features.map((f, i) => (
          <li
            key={i}
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: 6,
              fontSize: 12,
              color: 'var(--gem-muted)',
            }}
          >
            <span style={{ color: 'var(--gem-green)', flexShrink: 0 }}>✓</span>
            <span>{f}</span>
          </li>
        ))}
      </ul>

      {/* Subscribe button */}
      <div style={{ marginTop: 'auto' }}>
        {isFree ? (
          <div
            style={{
              fontSize: 12,
              color: 'var(--gem-muted)',
              textAlign: 'center',
              padding: '5px 0',
            }}
          >
            {isCurrent ? 'Your current plan' : 'No payment required'}
          </div>
        ) : (
          <GemButton
            variant={plan.isPopular ? 'accent' : 'default'}
            disabled={isCurrent || !walletConnected}
            onClick={() => onSubscribe(plan)}
            className="w-full"
            title={
              !walletConnected
                ? 'Connect wallet to subscribe'
                : isCurrent
                  ? 'Already on this plan'
                  : `Subscribe to ${plan.displayName}`
            }
          >
            {!walletConnected
              ? 'Connect wallet to subscribe'
              : isCurrent
                ? 'Current plan'
                : `Subscribe — $${plan.priceUsd}`}
          </GemButton>
        )}
      </div>
    </div>
  );
}

// ─── Main page ────────────────────────────────────────────────────────────────

export default function SubscriptionPage() {
  const { publicKey } = useWallet();
  const entitlement = useEntitlement();
  const [plans, setPlans] = useState<PlanDefinition[] | null>(null);
  const [plansError, setPlansError] = useState<string | null>(null);
  const [preview, setPreview] = useState<TxPreviewState | null>(null);

  // Fetch plan definitions on mount
  useEffect(() => {
    fetch('/api/subscription/plans')
      .then((r) => r.json())
      .then((data: { plans?: PlanDefinition[] }) => {
        if (Array.isArray(data.plans)) setPlans(data.plans);
        else setPlansError('Failed to load plan definitions');
      })
      .catch(() => setPlansError('Failed to load plan definitions'));
  }, []);

  const walletConnected = publicKey !== null;
  const walletDisplay = publicKey ? truncateWallet(publicKey.toBase58()) : null;

  function handleSubscribe(plan: PlanDefinition) {
    setPreview({ plan });
  }

  return (
    <div
      style={{
        minHeight: '100vh',
        background: 'var(--gem-bg)',
        color: 'var(--gem-text)',
        fontFamily: "'Trebuchet MS', Verdana, Geneva, sans-serif",
        fontSize: 13,
      }}
    >
      {/* Page header */}
      <div
        style={{
          borderBottom: '1px solid var(--gem-border)',
          padding: '16px 24px',
          background: 'var(--gem-surface)',
        }}
      >
        <h1 style={{ fontSize: 20, fontWeight: 700, marginBottom: 4 }}>Subscription</h1>
        <p style={{ color: 'var(--gem-muted)', fontSize: 12 }}>Manage your GEM HUNTER plan</p>
      </div>

      <div style={{ maxWidth: 900, margin: '0 auto', padding: 24 }}>
        {/* Current plan panel */}
        <div
          style={{
            background: 'var(--gem-card)',
            border: '1px solid var(--gem-border)',
            borderRadius: 6,
            padding: 16,
            marginBottom: 24,
          }}
        >
          <div
            style={{
              color: 'var(--gem-muted)',
              fontSize: 11,
              fontWeight: 700,
              textTransform: 'uppercase',
              letterSpacing: 1,
              marginBottom: 10,
            }}
          >
            Current Plan
          </div>

          {!walletConnected ? (
            <EmptyState title="Connect your wallet to view your subscription" />
          ) : entitlement.loading ? (
            <div>
              <Skeleton variant="line" width="200px" className="mb-2" />
              <Skeleton variant="line" width="140px" />
            </div>
          ) : (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 20, alignItems: 'center' }}>
              <div>
                <div style={{ fontSize: 11, color: 'var(--gem-muted)', marginBottom: 2 }}>
                  Wallet
                </div>
                <div style={{ fontFamily: 'monospace', fontSize: 12 }}>{walletDisplay}</div>
              </div>
              <div>
                <div style={{ fontSize: 11, color: 'var(--gem-muted)', marginBottom: 2 }}>Plan</div>
                <span
                  style={{
                    background:
                      entitlement.plan === 'free' ? 'var(--gem-card-hover)' : 'var(--gem-amber)',
                    color: entitlement.plan === 'free' ? 'var(--gem-muted)' : '#000',
                    fontWeight: 700,
                    fontSize: 11,
                    padding: '2px 8px',
                    borderRadius: 4,
                    textTransform: 'uppercase',
                  }}
                >
                  {entitlement.plan}
                </span>
              </div>
              {entitlement.expiryTs > 0 && (
                <div>
                  <div style={{ fontSize: 11, color: 'var(--gem-muted)', marginBottom: 2 }}>
                    Expires
                  </div>
                  <div style={{ fontSize: 12 }}>{formatTs(entitlement.expiryTs)}</div>
                </div>
              )}
              <div>
                <div style={{ fontSize: 11, color: 'var(--gem-muted)', marginBottom: 2 }}>
                  Status
                </div>
                {entitlement.error ? (
                  <span style={{ color: 'var(--gem-red)', fontSize: 12 }}>
                    ✕ Unverified — RPC error
                  </span>
                ) : entitlement.isActive ? (
                  <span style={{ color: 'var(--gem-green)', fontSize: 12 }}>
                    ✓ Verified on-chain
                  </span>
                ) : (
                  <span style={{ color: 'var(--gem-amber)', fontSize: 12 }}>⚠ Verifying…</span>
                )}
              </div>
            </div>
          )}

          {entitlement.error && <ErrorState message={entitlement.error} className="mt-3" />}
        </div>

        {/* Plan cards grid */}
        {plansError ? (
          <ErrorState message={plansError} />
        ) : !plans ? (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))',
              gap: 16,
            }}
          >
            {[0, 1, 2, 3].map((i) => (
              <div
                key={i}
                style={{
                  background: 'var(--gem-card)',
                  border: '1px solid var(--gem-border)',
                  borderRadius: 6,
                  padding: 20,
                  height: 240,
                }}
              >
                <Skeleton variant="line" className="mb-3" />
                <Skeleton variant="line" width="60%" className="mb-3" />
                <Skeleton variant="line" width="80%" className="mb-2" />
                <Skeleton variant="line" width="70%" />
              </div>
            ))}
          </div>
        ) : (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))',
              gap: 16,
              alignItems: 'start',
            }}
          >
            {plans.map((plan) => (
              <PlanCard
                key={plan.id}
                plan={plan}
                currentPlan={entitlement.plan as SubscriptionPlan}
                walletConnected={walletConnected}
                onSubscribe={handleSubscribe}
              />
            ))}
          </div>
        )}

        {/* Disclaimer footer */}
        <div
          style={{
            marginTop: 32,
            padding: '12px 16px',
            background: 'var(--gem-surface)',
            border: '1px solid var(--gem-border-subtle)',
            borderRadius: 4,
            fontSize: 11,
            color: 'var(--gem-muted)',
            lineHeight: 1.6,
          }}
        >
          <p style={{ marginBottom: 4 }}>
            GEM HUNTER subscriptions are non-refundable on-chain payments. No auto-renewal. Prices
            shown in USD equivalent paid in USDC on Solana.
          </p>
          <p>Payment powered by Solana. All fees displayed before signing.</p>
        </div>
      </div>

      {/* Transaction preview modal */}
      <TransactionPreviewModal preview={preview} onClose={() => setPreview(null)} />
    </div>
  );
}
