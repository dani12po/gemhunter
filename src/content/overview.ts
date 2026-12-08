/**
 * All UI text for the app Overview page (R9: English, centralised for i18n).
 */
export const OVERVIEW_CONTENT = {
  pageTitle: 'Overview',
  pageSubtitle: 'Your Gem Hunter workspace — live market data, watchlist, and recent activity',

  // ── Market pulse ───────────────────────────────────────────────────────────
  pulseTitle: 'Market pulse',
  pulseTokens: 'Tokens tracked',
  pulseTopGainer: 'Top gainer (1h)',
  pulseNarrative: 'Top narrative',
  pulseGems: 'High-score tokens',
  pulseEmpty: 'No live market data yet',
  pulseError: 'Market data unavailable',
  pulseUpdatedAgo: (seconds: number) =>
    `Updated ${seconds < 60 ? `${seconds}s` : `${Math.floor(seconds / 60)}m`} ago · DexScreener`,

  // ── Top opportunities ──────────────────────────────────────────────────────
  topTitle: 'Top opportunities',
  topSubtitle: 'Highest-scoring tokens from the live scanner feed',
  topEmpty: 'No opportunities yet',
  topEmptyDescription: 'Open the scanner to discover tokens — the best scores appear here.',
  topCta: 'Open scanner',
  topScore: 'Score',
  topLiquidity: 'Liquidity',
  top1h: '1h',

  // ── Watchlist ──────────────────────────────────────────────────────────────
  watchlistTitle: 'Watchlist',
  watchlistEmpty: 'Nothing on your watchlist',
  watchlistEmptyDescription: 'Star tokens in the scanner to track them here.',
  watchlistCta: 'Open scanner',
  watchlistCount: (n: number, max: number) => `${n} / ${max} slots used`,

  // ── Recent activity ───────────────────────────────────────────────────────
  activityTitle: 'Recent activity',
  activityEmpty: 'No activity yet',
  activityEmptyDescription:
    'Confirmed swaps, token creations, and LP burns from this browser appear here.',
  activityAgo: (seconds: number) =>
    seconds < 60
      ? 'just now'
      : seconds < 3600
        ? `${Math.floor(seconds / 60)}m ago`
        : seconds < 86400
          ? `${Math.floor(seconds / 3600)}h ago`
          : `${Math.floor(seconds / 86400)}d ago`,
  activityLabel: {
    swap: 'Swap',
    'create-token': 'Create token',
    'burn-lp': 'Burn LP',
    'add-liquidity': 'Add liquidity',
  },

  // ── Your plan ──────────────────────────────────────────────────────────────
  planTitle: 'Your plan',
  planCurrent: 'Current plan',
  planFreeNote: 'Free tier — no payment required',
  planQuota: (remaining: number) => `${remaining} AI requests left today`,
  planViewPlans: 'View plans',

  // ── Quick actions ──────────────────────────────────────────────────────────
  quickTitle: 'Quick actions',
  quickScan: 'Scan',
  quickScanDescription: 'Discover new tokens',
  quickSwap: 'Swap',
  quickSwapDescription: 'Trade via Jupiter',
  quickCreate: 'Create token',
  quickCreateDescription: 'Launch on Solana',
  quickLiquidity: 'Add liquidity',
  quickLiquidityDescription: 'Provide to a pool',

  // ── Banners ────────────────────────────────────────────────────────────────
  bannerDevnet: 'Devnet mode — tokens and balances have no real value.',
} as const;
