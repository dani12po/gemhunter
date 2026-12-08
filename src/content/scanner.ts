/**
 * All UI text for the scanner page (R9: English, centralised for i18n).
 * No display strings should be hardcoded in components.
 */

export const SCANNER_CONTENT = {
  // Page title / toolbar
  pageTitle: 'Token Scanner',
  pageSubtitle: 'Live Solana token data · Not financial advice',

  // Scan modes
  modeLatest: 'Latest',
  modeBoosted: 'Boosted',
  modeBoth: 'Both',

  // Presets
  presetGem: 'Gem',
  presetSafe: 'Safe',
  presetDegen: 'Degen',
  presetNarrative: 'Narrative',
  presetCustom: 'Custom',

  // Toolbar actions
  refresh: 'Refresh',
  exportCsv: 'Export CSV',
  viewTable: 'Table',
  viewCards: 'Cards',
  filters: 'Filters',

  // Data attribution
  dataSource: 'DexScreener',
  updatedAgo: (seconds: number) => `Updated ${seconds}s ago · DexScreener`,
  staleWarning: 'Showing cached data',

  // Stats
  statTokens: 'Tokens',
  statGems: 'Gems',
  statBoosted: 'Boosted',
  statTopNarrative: 'Top Narrative',

  // Table columns
  colToken: 'Token',
  colPrice: 'Price',
  col5m: '5m',
  col1h: '1h',
  col24h: '24h',
  colLiquidity: 'Liquidity',
  colVol24h: 'Vol 24h',
  colMcap: 'MCap',
  colAge: 'Age',
  colTxns: 'Txns',
  colScore: 'Score',
  colRisk: 'Risk',
  colActions: 'Actions',

  // Actions
  actionWatch: 'Watch',
  actionUnwatch: 'Unwatch',
  actionSwap: 'Swap',
  actionOpen: 'Open',
  actionCopy: 'Copy',
  actionCopied: 'Copied',
  actionMore: '…',

  // Search
  searchPlaceholder: 'Search name, symbol, or paste address…',
  searchInvalidAddress: 'Invalid Solana address',
  searchFetchingCA: 'Fetching…',

  // Filter labels
  filterLiqMin: 'Liq min ($)',
  filterVolMin: 'Vol min ($)',
  filterAgeMax: 'Age max (h)',
  filterDelta1h: '1h Δ min (%)',
  filterTxnMin: 'Txns min',
  filterMcapMax: 'MCap max ($)',
  filterLiqMax: 'Liq max ($)',
  filterRisk: 'Risk level',
  filterRiskAll: 'All',
  filterReset: 'Reset Filters',

  // States
  loadingText: 'Scanning Solana for gems…',
  emptyTitle: 'No tokens match your filters',
  emptyDescription: 'Try loosening filters or switching scan mode.',
  emptyAction: 'Reset Filters',
  errorTitle: 'Failed to load tokens',
  errorRetry: 'Retry',

  // Detail sheet
  detailScoreBreakdown: 'Score Breakdown',
  detailRiskFlags: 'Risk Flags',
  detailLinks: 'Links',
  detailSwap: 'Swap',
  detailWatch: 'Watch',
  detailDisclaimer: 'This is not financial advice. Scores reflect heuristic data quality, not investment potential.',
  detailLiqLockUnknown: 'Liquidity lock: unknown',
  detailMcapUnknown: 'Market cap: unknown',
  detailAgeUnknown: 'Age: unknown',

  // Risk labels
  riskHigh: 'High Risk',
  riskMedium: 'Medium Risk',
  riskLow: 'Low Risk',

  // Gem score labels
  gemUltra: 'Ultra Gem',
  gemGem: 'Gem',
  gemPotential: 'Potential',
  gemWatch: 'Watch',
  gemNormal: 'Normal',

  // Watchlist tab
  watchlistTitle: 'Watchlist',
  watchlistEmpty: 'No tokens in your watchlist yet.',
  watchlistMax: 'Watchlist limit: 50 tokens',

  // CSV export
  csvFilenamePrefix: 'gem-hunter',
};

export type ScannerContent = typeof SCANNER_CONTENT;
