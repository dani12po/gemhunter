/**
 * All UI text for Subscription / Pricing (R9: English, centralised for i18n).
 * Honesty: the on-chain subscription program is NOT deployed — every wallet
 * resolves to the Free plan (source = fallback_free). No payment flow exists.
 */
export const SUBSCRIPTION_CONTENT = {
  // App page
  appTitle: 'Subscription',
  appSubtitle: 'Manage your GEM HUNTER plan',
  currentPlan: 'Current plan',
  wallet: 'Wallet',
  expires: 'Expires',
  status: 'Status',
  statusVerified: 'Verified',
  statusMock: 'Mock mode — program not deployed',
  statusUnverified: 'Unverified — RPC error',

  // Shared plan components
  popularLabel: 'Popular',
  currentPlanLabel: 'Current plan',
  perMonth: '/ 30 days',
  perWeek: '/ 7-day pass',
  freeForever: 'Free forever',
  priceUsdc: (usd: string) => `$${usd} USDC`,

  // Honesty (mock program)
  mockBannerTitle: 'Paid plans are not available yet. No payment will be taken.',
  mockBannerBody:
    'The on-chain subscription program is not deployed. Every wallet currently resolves to the Free plan. Subscribe buttons are disabled until real billing launches.',
  subscribeDisabledReason: 'Payments are not enabled yet — the subscription program is not deployed.',
  comingSoonLabel: 'Coming soon',

  // Comparison table
  comparisonTitle: 'Plan comparison',
  featureColumn: 'Feature',
  aiPerDay: 'AI requests/day',
  mcpPerDay: 'MCP calls/day',
  history: 'Token history',
  includes: 'Included in this plan',
  notIncluded: 'Not in this plan',
  featureIncluded: 'Included',
  featureNotIncluded: 'Not included',

  // Footer notes
  footerNote:
    'Paid plans will be on-chain USDC payments on Solana. No auto-renewal — each purchase is a fresh, explicitly signed transaction. On-chain payments are final.',
} as const;

/**
 * Local PlanId for this content module — still uses legacy identifiers
 * because PlanDefinition.id is typed as SubscriptionPlan from chain/types
 * ('free' | 'starter' | 'pro' | 'elite'). Display names have been updated to
 * 'Intro' and 'Premium' per ADR-009. Full type migration is deferred.
 */
export type PlanId = 'free' | 'starter' | 'pro' | 'elite';

/** Feature row in the comparison matrix. */
export interface PlanFeatureRow {
  label: string;
  /** Value per plan, indexed by plan id order [free, starter, pro, elite]. */
  values: [string, string, string, string];
  /** When false, values mean "not included" and render with the strip icon. */
  numeric?: boolean;
}

/**
 * Build the plan comparison matrix (pure — unit tested).
 * Numeric quotas come from the server constants, not hardcoded UI numbers.
 */
export function buildPlanFeatureMatrix(
  aiPerDay: Record<PlanId, number>,
  mcpPerDay: Record<PlanId, number>,
): PlanFeatureRow[] {
  const planOrder: PlanId[] = ['free', 'starter', 'pro', 'elite'];
  const pick = (m: Record<PlanId, number>) =>
    planOrder.map((p) => new Intl.NumberFormat('en-US').format(m[p])) as [string, string, string, string];
  return [
    { label: 'AI requests/day', values: pick(aiPerDay), numeric: true },
    { label: 'MCP calls/day', values: pick(mcpPerDay), numeric: true },
    { label: 'Watchlist assets', values: ['10', '50', '250', '1,000'], numeric: true },
    { label: 'Wallet watchlists', values: ['2', '10', '50', '200'], numeric: true },
    { label: 'Token history', values: ['24h', '7d', '30d', '90d'], numeric: true },
    { label: 'Read-only MCP', values: ['yes', 'yes', 'yes', 'yes'] },
    { label: 'Swap preparation', values: ['no', 'no', 'yes', 'yes'] },
    { label: 'Batch security reports', values: ['no', 'no', 'no', 'yes'] },
  ];
}
