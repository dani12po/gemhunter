/**
 * src/lib/entitlements/features.ts
 *
 * Typed registry of premium features (P06). Single source of truth for:
 *   - feature id + user-facing label
 *   - minimum plan required (canonical ids: intro | pro | premium)
 *   - lifetime trial allowance (uses per visitor identity)
 *   - what the user sees / is told when locked
 *
 * Server-enforced: the trial engine (/api/trial/*) and the premium API
 * routes read this registry. The UI reads it only for labels.
 *
 * Safe to import from client and server code (no server-only imports).
 */

export type MinPlan = 'intro' | 'pro' | 'premium';

export interface PremiumFeatureDef {
  /** User-facing label. */
  label: string;
  /** Minimum plan that unlocks the feature permanently. */
  minPlan: MinPlan;
  /** Lifetime trial uses per visitor identity (P06 default: 2). */
  trialUses: number;
  /** Shown in the unlock tooltip ("What you just unlocked"). */
  description: string;
  /** Shown in the locked overlay. */
  lockedMessage: string;
}

export const PREMIUM_FEATURES = {
  'terminal.liquidity_depth': {
    label: 'Liquidity Depth Analysis',
    minPlan: 'intro',
    trialUses: 2,
    description: 'Full liquidity chart and depth estimate',
    lockedMessage: 'Upgrade to see liquidity depth',
  },
  'terminal.holder_bubblemap': {
    label: 'Holder Bubble Map',
    minPlan: 'intro',
    trialUses: 2,
    description: 'Visual breakdown of top holder concentration',
    lockedMessage: 'Upgrade to see holder distribution',
  },
  'terminal.whale_feed': {
    label: 'Whale Activity Feed',
    minPlan: 'pro',
    trialUses: 2,
    description: 'Large transaction feed for this token',
    lockedMessage: 'Pro plan required for whale feed',
  },
  'analysis.deep_report': {
    label: 'Deep Analysis Report',
    minPlan: 'intro',
    trialUses: 2,
    description: 'Multi-source risk + price analysis',
    lockedMessage: 'Upgrade for full analysis report',
  },
  'ai.deep_research': {
    label: 'AI Deep Research',
    minPlan: 'pro',
    trialUses: 2,
    description: 'AI-grounded research with evidence citations',
    lockedMessage: 'Pro plan required for AI research',
  },
  'chart.advanced_indicators': {
    label: 'Advanced Chart Indicators',
    minPlan: 'intro',
    trialUses: 2,
    description: 'VWAP, SMA, EMA overlays on price chart',
    lockedMessage: 'Upgrade for advanced indicators',
  },
} as const satisfies Record<string, PremiumFeatureDef>;

export type PremiumFeatureId = keyof typeof PREMIUM_FEATURES;

/** All feature ids (stable order for UI lists). */
export const PREMIUM_FEATURE_IDS = Object.keys(PREMIUM_FEATURES) as PremiumFeatureId[];

/** Type guard for untrusted feature ids (trust boundary: request bodies). */
export function isPremiumFeatureId(id: unknown): id is PremiumFeatureId {
  return typeof id === 'string' && id in PREMIUM_FEATURES;
}

/** Default trial allowance when a feature does not override it. */
export const TRIAL_USES_DEFAULT = 2;

/** Trial uses for a feature (env override via TRIAL_USES_DEFAULT only at engine level). */
export function trialUsesFor(feature: PremiumFeatureId): number {
  const def = PREMIUM_FEATURES[feature];
  return def.trialUses ?? TRIAL_USES_DEFAULT;
}
