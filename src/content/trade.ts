/**
 * All UI text for trading-related pages (R9: English, centralised for i18n).
 * Covers: Swap, Create Token, Liquidity, Burn LP.
 * No display strings should be hardcoded in components — import from here.
 */

export const TRADE_CONTENT = {
  // ─── Shared ────────────────────────────────────────────────────────────────

  confirmButton: 'Confirm',
  cancelButton: 'Cancel',
  closeButton: 'Close',
  backButton: 'Back',
  connectWallet: 'Connect Wallet',
  walletNotConnected: 'Connect your wallet to continue.',
  loadingText: 'Loading…',
  processingText: 'Processing…',
  successText: 'Transaction confirmed.',
  errorFallback: 'Something went wrong. Please try again.',

  // ─── Network / environment banners ─────────────────────────────────────────

  bannerNetworkMismatch:
    'Your wallet is on a different network. Switch to match the app network.',
  bannerMainnetWarning:
    'You are on mainnet. Transactions use real funds and cannot be undone.',
  bannerDevnetNotice: 'You are on devnet. Tokens have no real value.',
  bannerReadOnly: 'Your wallet is in read-only mode. Connect a signer to trade.',

  // ─── Swap ──────────────────────────────────────────────────────────────────

  swapTitle: 'Swap',
  swapSubtitle: 'Trade tokens instantly via Jupiter aggregator.',
  swapButtonLabel: 'Swap',
  swapButtonLoading: 'Swapping…',
  swapButtonApprove: 'Approve in Wallet',
  swapInputLabel: 'You Pay',
  swapOutputLabel: 'You Receive',
  swapInputPlaceholder: '0.00',
  swapOutputPlaceholder: '0.00',
  swapSelectToken: 'Select token',
  swapSlippageLabel: 'Slippage Tolerance',
  swapSlippagePlaceholder: '0.5',
  swapSlippageUnit: '%',
  swapPriceImpactLabel: 'Price Impact',
  swapMinReceivedLabel: 'Minimum Received',
  swapRouteSummaryLabel: 'Route',
  swapPlatformFeeLabel: 'Platform Fee',
  swapNetworkFeeLabel: 'Network Fee',
  swapFeesApplied: 'Fee applied',
  swapFeesNotApplied: 'No fee',
  swapInsufficientBalance: 'Insufficient balance.',
  swapEnterAmount: 'Enter an amount.',
  swapSelectBothTokens: 'Select both tokens.',
  swapSameToken: 'Input and output tokens must differ.',
  swapTxSuccess: 'Swap confirmed.',
  swapTxFailed: 'Swap failed. Please try again.',
  swapTxCancelled: 'Swap cancelled.',
  swapSlippageExceeded: 'Slippage exceeded. Try increasing slippage or reducing trade size.',
  swapExpired: 'Transaction expired. Please try again.',
  swapQuoteLoadingText: 'Fetching best route…',
  swapQuoteError: 'Could not fetch a quote. Try again.',
  swapQuoteStale: 'Quote may be outdated. Refresh for the latest price.',
  swapMaxLabel: 'Max',
  swapHalfLabel: 'Half',
  swapReverseTokens: 'Reverse tokens',
  swapSettingsTitle: 'Swap Settings',
  swapSettingsSave: 'Save',
  swapConfirmTitle: 'Confirm Swap',
  swapRateLabel: 'Rate',
  swapSlippageRangeError: 'Slippage must be between 0.05% and 50%',
  swapSlippageHighWarning:
    'High slippage. Your trade may be executed at a worse price.',
  swapPriceImpactHighWarning:
    'High price impact. You may receive significantly less than the displayed estimate.',
  swapHighRiskTokenWarning: (symbol: string) =>
    `High risk token: ${symbol} is flagged HIGH risk by the scanner. Verify the contract address before trading.`,

  // ─── Token Selector Modal ──────────────────────────────────────────────────

  tokenSelectorTitle: 'Select a Token',
  tokenSelectorSearchPlaceholder: 'Search name, symbol, or paste address…',
  tokenSelectorNoResults: 'No tokens found.',
  tokenSelectorPopularLabel: 'Popular',
  tokenSelectorRecentLabel: 'Recently Used',
  tokenSelectorHeldBadge: 'held',

  // ─── Create Token ──────────────────────────────────────────────────────────

  createTokenTitle: 'Create Token',
  createTokenSubtitle: 'Deploy a new SPL token on Solana.',
  createTokenButtonLabel: 'Create Token',
  createTokenButtonLoading: 'Creating…',
  createTokenNameLabel: 'Token Name',
  createTokenNamePlaceholder: 'My Token',
  createTokenSymbolLabel: 'Symbol',
  createTokenSymbolPlaceholder: 'MTK',
  createTokenDecimalsLabel: 'Decimals',
  createTokenDecimalsPlaceholder: '9',
  createTokenSupplyLabel: 'Initial Supply',
  createTokenSupplyPlaceholder: '1000000',
  createTokenImageLabel: 'Token Image',
  createTokenDescriptionLabel: 'Description',
  createTokenDescriptionPlaceholder: 'A brief description of your token…',
  createTokenRevokeMint: 'Revoke Mint Authority',
  createTokenRevokeFreeze: 'Revoke Freeze Authority',
  createTokenRevokeMintInfo: 'Prevents any new tokens from being minted after creation.',
  createTokenRevokeFreezeInfo: 'Prevents accounts from being frozen.',
  createTokenFeeEstimate: 'Estimated fee',
  createTokenSuccess: 'Token created successfully.',
  createTokenFailed: 'Failed to create token. Please try again.',
  createTokenNameRequired: 'Token name is required.',
  createTokenSymbolRequired: 'Symbol is required.',
  createTokenSymbolTooLong: 'Symbol must be 10 characters or fewer.',
  createTokenDecimalsInvalid: 'Decimals must be a whole number between 0 and 9.',
  createTokenSupplyInvalid: 'Supply must be a positive number.',
  createTokenWarningMainnet:
    'You are about to deploy a token on mainnet. This uses real SOL and cannot be undone.',

  // ─── Liquidity ─────────────────────────────────────────────────────────────

  liquidityTitle: 'Liquidity',
  liquiditySubtitle: 'Add or remove liquidity from Raydium pools.',
  liquidityAddTab: 'Add Liquidity',
  liquidityRemoveTab: 'Remove Liquidity',
  liquidityAddButtonLabel: 'Add Liquidity',
  liquidityAddButtonLoading: 'Adding…',
  liquidityRemoveButtonLabel: 'Remove Liquidity',
  liquidityRemoveButtonLoading: 'Removing…',
  liquidityTokenALabel: 'Token A',
  liquidityTokenBLabel: 'Token B',
  liquidityAmountALabel: 'Amount A',
  liquidityAmountBLabel: 'Amount B',
  liquidityAmountAPlaceholder: '0.00',
  liquidityAmountBPlaceholder: '0.00',
  liquidityPoolShareLabel: 'Your Pool Share',
  liquidityTotalLiquidityLabel: 'Total Liquidity',
  liquidityLpTokensLabel: 'LP Tokens Received',
  liquiditySlippageLabel: 'Slippage Tolerance',
  liquiditySelectPool: 'Select a pool',
  liquidityNoPoolFound: 'No pool found for this pair.',
  liquidityInsufficientBalance: 'Insufficient balance for one or both tokens.',
  liquidityAddSuccess: 'Liquidity added successfully.',
  liquidityAddFailed: 'Failed to add liquidity. Please try again.',
  liquidityRemoveSuccess: 'Liquidity removed successfully.',
  liquidityRemoveFailed: 'Failed to remove liquidity. Please try again.',
  liquidityWarningMainnet:
    'Adding liquidity on mainnet uses real funds. Ensure you understand impermanent loss.',

  // ─── Burn LP ───────────────────────────────────────────────────────────────

  burnLpTitle: 'Burn LP Tokens',
  burnLpSubtitle: 'Permanently burn LP tokens to remove liquidity.',
  burnLpButtonLabel: 'Burn LP Tokens',
  burnLpButtonLoading: 'Burning…',
  burnLpAmountLabel: 'Amount to Burn',
  burnLpAmountPlaceholder: '0.00',
  burnLpMaxLabel: 'Max',
  burnLpBalanceLabel: 'LP Token Balance',
  burnLpEstimatedValueLabel: 'Estimated Value',
  burnLpWarning:
    'Burning LP tokens is irreversible. The underlying tokens will be permanently removed from the pool.',
  burnLpConfirmTitle: 'Confirm Burn',
  burnLpConfirmMessage: (amount: string, symbol: string) =>
    `Are you sure you want to burn ${amount} ${symbol} LP tokens? This cannot be undone.`,
  burnLpSuccess: 'LP tokens burned successfully.',
  burnLpFailed: 'Failed to burn LP tokens. Please try again.',
  burnLpAmountInvalid: 'Enter a valid amount to burn.',
  burnLpInsufficientBalance: 'Amount exceeds your LP token balance.',
  burnLpSelectToken: 'Select LP token to burn.',
} as const;

export type TradeContent = typeof TRADE_CONTENT;
