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
  // ─── Network guard (T6) ─────────────────────────────────────────────────────

  networkMismatchBanner: (wallet: string, app: string) =>
    `Your wallet is connected to ${wallet} but the app is on ${app}. Switch your wallet network to continue trading.`,
  mainnetBanner: 'Mainnet — real funds. Transactions use real SOL and cannot be undone.',
  txDisabledByNetwork: 'Trading is disabled until the wallet network matches the app.',

  // ─── Create Token wizard (T3) ─────────────────────────────────────────────

  createTokenStep1Title: 'Details',
  createTokenStep2Title: 'Options',
  createTokenStep3Title: 'Review & Create',
  createTokenWebsiteLabel: 'Website',
  createTokenTwitterLabel: 'Twitter',
  createTokenTelegramLabel: 'Telegram',
  createTokenLogoLabel: 'Token Logo (PNG/JPG)',
  createTokenLogoTooLarge: 'File is too large. Maximum size is 500KB.',
  createTokenLogoInvalidType: 'Only PNG and JPG images are allowed.',
  createTokenLogoHint: 'Logo is uploaded to IPFS and referenced by on-chain metadata.',
  createTokenNextStep: 'Continue',
  createTokenReviewFieldLabel: 'Field',
  createTokenFeesTitle: 'Fee Breakdown',
  createTokenFeeBase: 'Base creation fee',
  createTokenFeeOptional: 'Optional metadata fields',
  createTokenFeeSecurity: 'Security options',
  createTokenFeeTotal: 'Total',
  createTokenReviewWarning: 'Review carefully. The platform fee is charged in the creation transaction.',
  createTokenImmutableInfo: 'Metadata becomes permanent — name, symbol and logo can never be changed.',
  createTokenMissingWallet: 'Connect your wallet to create a token.',
  createTokenFeeWalletMissing:
    'Platform fee wallet is not configured. Set NEXT_PUBLIC_PLATFORM_FEE_WALLET in .env.local.',
  createTokenInsufficientBalance: (required: string, balance: string) =>
    `Insufficient SOL. Required: ~${required} SOL, your balance: ${balance} SOL.`,
  createTokenUploadingMetadata: 'Uploading metadata to IPFS…',
  createTokenBuildingTx: 'Building transaction…',
  createTokenAwaitingSignature: 'Waiting for wallet signature…',
  createTokenAwaitingConfirmation: 'Waiting for blockchain confirmation…',
  createTokenSuccessTitle: 'Token Created',
  createTokenMintLabel: 'Mint Address (CA)',
  createTokenAtaLabel: 'Token Account (ATA)',
  createTokenAddLiquidity: 'Add Liquidity',
  createTokenOpenScanner: 'Open in Scanner',
  createTokenCreateAnother: 'Create Another Token',
  createTokenNetworkNote: (network: string) =>
    `Your token will be created on Solana ${network}. Verify all details before confirming.`,

  // ─── Liquidity (T4 additions) ─────────────────────────────────────────────

  liquidityLockUnavailable:
    'LP lock is not available yet (requires an audited escrow program). LP tokens stay in your wallet until an audited escrow program is integrated.',
  liquidityTxSummaryTitle: 'Transaction Summary',
  liquidityYouAdd: 'You add',
  liquidityYouReceive: 'You receive (minimum)',
  liquidityMinReceive: 'Minimum received (1% slippage)',
  liquidityEstNetworkFee: 'Estimated network fee',
  liquidityPoolExists: 'Existing pool detected',
  liquidityNewPool: 'A new pool will be created',
  liquidityCheckingPool: 'Checking pool…',
  liquidityPoolNotFound: 'No pool found for this pair — a new one will be created.',
  liquidityLpPreview: 'Estimated LP tokens',
  liquiditySwitchToAdd: 'Add Liquidity',
  liquidityPrefilledMint: (mint: string) => `Prefilled token B from mint ${mint}.`,

  // ─── Burn LP (T5) ───────────────────────────────────────────────────────────

  burnLpDialogTitle: 'Confirm Burn — Irreversible',
  burnLpDialogBody: 'Type BURN to confirm. This action cannot be undone.',
  burnLpDialogInputLabel: 'Type BURN to confirm',
  burnLpConfirmWord: 'BURN',
  burnLpDialogAmount: 'LP amount to burn',
  burnLpDialogPercent: 'Share of position',
  burnLpDialogIrreversible: 'Irreversible — this cannot be undone.',
  burnLpConfirmButton: 'Burn LP Tokens',
  burnLpCancelWait: 'Cancel',
  burnLpWarningsTitle: 'Before you burn, understand:',
  burnLpScanRequired: 'Connect your wallet to scan positions.',
  burnLpScanButton: 'Scan Now',
  burnLpScanning: 'Scanning…',
  burnLpNoPositions: 'No Raydium CPMM LP tokens found in your wallet.',
  burnLpSelectPosition: 'Select a liquidity position to continue.',
  burnLpPercentLabel: 'Burn Percentage',
  burnLpFullPosition: 'Full position — the LP token account will be closed.',
  burnLpBurnButton: 'Burn Liquidity',
  burnLpProcessing: 'Preparing burn transaction…',
  burnLpSignatureWait: 'Waiting for wallet signature…',
  burnLpConfirmWait: 'Confirming transaction…',
  burnLpSelectValid: 'Select a position and connect your wallet first.',
}

/** Warnings shown in the Burn LP confirmation dialog (T5). */
export const BURN_WARNINGS = [
  'Burning LP tokens is irreversible. You cannot undo this action.',
  'The underlying pool liquidity you owned is permanently removed from your control.',
  'You will lose all future trading fee earnings from this position.',
  'You will not be able to withdraw the paired tokens via this position again.',
  'Burning does not automatically raise the token price — scarcity effects are not guaranteed.',
] as const;

export type TradeContent = typeof TRADE_CONTENT;
