'use client';
/**
 * TrialGate — wraps a premium panel/feature with trial-aware access control.
 *
 * Behaviour:
 *   - Paid plan (via entitlement context): renders children directly.
 *   - Trial available (remaining > 0): shows "Try free · N left" chip;
 *     on first click it calls POST /api/trial/consume, then renders children
 *     with the signed grant in context, and fires a one-shot "reveal" tooltip.
 *   - Trial exhausted (remaining === 0): renders children blurred with a
 *     locked overlay, feature description, plan comparison note, and
 *     "Planned — payments not live" label. No fake purchase button.
 *
 * Hard rules (R3: no fake payment flows):
 *   - Never shows a "Buy" or "Subscribe" button.
 *   - Locked state shows "Planned — payments not live".
 *   - Grant is obtained from the server; the UI never self-grants access.
 *
 * Client-only. No server-only imports.
 */

import React, { useState, useCallback, createContext, useContext } from 'react';
import { Lock, Sparkles } from 'lucide-react';
import type { PremiumFeatureId } from '@/lib/entitlements/features';
import { PREMIUM_FEATURES } from '@/lib/entitlements/features';

// ─── Grant context ────────────────────────────────────────────────────────────

interface GrantCtx {
  grant: string | null;
  grantExpiresAt: number | null;
}

const GrantContext = createContext<GrantCtx>({ grant: null, grantExpiresAt: null });

/** Access the signed trial grant within a TrialGate-rendered subtree. */
export function useTrialGrant(): GrantCtx {
  return useContext(GrantContext);
}

// ─── Types ─────────────────────────────────────────────────────────────────────

export interface TrialGateProps {
  feature: PremiumFeatureId;
  /** Resource the trial is bound to (e.g. token address). Defaults to 'global'. */
  resourceKey?: string;
  /** Children: the premium content to gate. */
  children: React.ReactNode;
  /** Override className on the outer wrapper. */
  className?: string;
}

type TrialMode = 'idle' | 'loading' | 'open' | 'locked' | 'plan';

interface TrialState {
  mode: TrialMode;
  remaining: number | null;
  grant: string | null;
  grantExpiresAt: number | null;
  justUnlocked: boolean;
  error: string | null;
}

// ─── Component ───────────────────────────────────────────────────────────────

export function TrialGate({ feature, resourceKey = 'global', children, className }: TrialGateProps) {
  const def = PREMIUM_FEATURES[feature];

  const [state, setState] = useState<TrialState>({
    mode: 'idle',
    remaining: def.trialUses,
    grant: null,
    grantExpiresAt: null,
    justUnlocked: false,
    error: null,
  });

  const handleTryFree = useCallback(async () => {
    setState((s) => ({ ...s, mode: 'loading', error: null }));
    try {
      const res = await fetch('/api/trial/consume', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ feature, resourceKey }),
      });
      const data = (await res.json()) as {
        allowed: boolean;
        mode: 'trial' | 'plan' | 'locked';
        remaining: number | null;
        grant?: string;
        grantExpiresAt?: number;
      };

      if (data.allowed) {
        setState({
          mode: data.mode === 'plan' ? 'plan' : 'open',
          remaining: data.remaining,
          grant: data.grant ?? null,
          grantExpiresAt: data.grantExpiresAt ?? null,
          justUnlocked: true,
          error: null,
        });
        // Clear the "just unlocked" flag after 4s
        setTimeout(() => setState((s) => ({ ...s, justUnlocked: false })), 4000);
      } else {
        setState((s) => ({
          ...s,
          mode: 'locked',
          remaining: 0,
          error: null,
        }));
      }
    } catch {
      setState((s) => ({
        ...s,
        mode: 'locked',
        error: 'Could not reach trial service',
      }));
    }
  }, [feature, resourceKey]);

  // Plan access: render directly (no trial needed)
  if (state.mode === 'plan') {
    return (
      <GrantContext.Provider value={{ grant: state.grant, grantExpiresAt: state.grantExpiresAt }}>
        <div className={className}>{children}</div>
      </GrantContext.Provider>
    );
  }

  // Open (trial granted): render children, show brief tooltip
  if (state.mode === 'open') {
    return (
      <GrantContext.Provider value={{ grant: state.grant, grantExpiresAt: state.grantExpiresAt }}>
        <div className={`relative ${className ?? ''}`}>
          {children}
          {state.justUnlocked && (
            <div
              role="status"
              aria-live="polite"
              className="absolute left-1/2 top-2 z-20 -translate-x-1/2 rounded-full bg-accent px-3 py-1 text-xs font-semibold text-gh-bg shadow"
            >
              <Sparkles size={11} className="mr-1 inline" />
              {def.description}
            </div>
          )}
        </div>
      </GrantContext.Provider>
    );
  }

  // Idle: show "Try free · N left" chip
  if (state.mode === 'idle') {
    return (
      <div className={`relative ${className ?? ''}`}>
        {/* Blurred preview */}
        <div className="pointer-events-none select-none blur-sm" aria-hidden>
          {children}
        </div>
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-gh-bg/60 backdrop-blur-[2px]">
          <button
            type="button"
            onClick={() => void handleTryFree()}
            className="inline-flex items-center gap-1.5 rounded-full bg-accent px-4 py-1.5 text-sm font-semibold text-gh-bg shadow transition hover:bg-accent-dim focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
          >
            <Sparkles size={14} />
            Try free
            {state.remaining != null && state.remaining > 0 && (
              <span className="ml-1 rounded-full bg-gh-bg/20 px-1.5 py-0.5 text-xs">
                {state.remaining} left
              </span>
            )}
          </button>
          <p className="max-w-xs text-center text-xs text-gh-muted">{def.lockedMessage}</p>
        </div>
      </div>
    );
  }

  // Loading: spinner overlay
  if (state.mode === 'loading') {
    return (
      <div className={`relative ${className ?? ''}`}>
        <div className="pointer-events-none select-none blur-sm" aria-hidden>
          {children}
        </div>
        <div className="absolute inset-0 flex items-center justify-center bg-gh-bg/60">
          <div className="h-5 w-5 animate-spin rounded-full border-2 border-accent border-t-transparent" role="status" aria-label="Loading" />
        </div>
      </div>
    );
  }

  // Locked: blurred preview + honest locked state
  return (
    <div className={`relative ${className ?? ''}`}>
      {/* Blurred content preview */}
      <div className="pointer-events-none select-none blur-md" aria-hidden>
        {children}
      </div>

      {/* Locked overlay */}
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 rounded bg-gh-bg/80 px-4 py-6 backdrop-blur-sm">
        <Lock size={20} className="text-gh-muted" aria-hidden />
        <p className="text-center text-sm font-medium text-gh-text">{def.label}</p>
        <p className="text-center text-xs text-gh-muted">{def.lockedMessage}</p>
        <div className="mt-1 rounded border border-gh-border-subtle bg-gh-surface px-3 py-2 text-center text-xs text-gh-muted">
          <span className="font-medium">Requires {def.minPlan} plan</span>
          <br />
          <span className="italic">Planned — payments not live</span>
        </div>
        {state.error && (
          <p className="mt-1 text-xs text-negative">{state.error}</p>
        )}
      </div>
    </div>
  );
}
