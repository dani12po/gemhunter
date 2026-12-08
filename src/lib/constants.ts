/**
 * Application-wide constants.
 * Fee wallet and explorer URLs are NOT hardcoded here — read from env/explorer helpers.
 * See: src/lib/env/client.ts (NEXT_PUBLIC_PLATFORM_FEE_WALLET)
 *      src/lib/explorer.ts (explorerTxUrl, explorerAddressUrl)
 */
import type { FilterData } from './types';

// ─── Platform fee ─────────────────────────────────────────────────────────────
// PLATFORM_FEE_BPS: also set server-side via serverEnv.PLATFORM_FEE_BPS (default 50)
export const PLATFORM_FEE_BPS = 50; // 0.5%

/**
 * Returns the platform fee wallet address from environment.
 * Returns undefined when not configured — callers must handle that explicitly
 * (block the action with a clear error). Never falls back to a hardcoded address.
 * Set NEXT_PUBLIC_PLATFORM_FEE_WALLET in .env.local.
 */
export function getPlatformFeeWallet(): string | undefined {
  const wallet = process.env.NEXT_PUBLIC_PLATFORM_FEE_WALLET;
  if (!wallet) {
    console.error(
      '[constants] NEXT_PUBLIC_PLATFORM_FEE_WALLET is not set — fee actions are disabled. ' +
        'Set it in .env.local to your Solana wallet address.',
    );
  }
  return wallet;
}

// ─── Token mints ──────────────────────────────────────────────────────────────
export const SOL_MINT = 'So11111111111111111111111111111111111111112';
export const USDC_MINT = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';

// ─── API endpoints ────────────────────────────────────────────────────────────
export const API_LATEST_PROFILES = 'https://api.dexscreener.com/token-profiles/latest/v1';
export const API_BOOSTED_LATEST = 'https://api.dexscreener.com/token-boosts/latest/v1';
export const API_TOKEN_PAIRS = 'https://api.dexscreener.com/latest/dex/tokens/';
// API_PUMPFUN_GRADUATED removed (GH-F06: was identical to API_LATEST_PROFILES, not a separate feed)
export const API_DEXSCREENER_SEARCH = 'https://api.dexscreener.com/latest/dex/search?q=';

// ─── Presets ──────────────────────────────────────────────────────────────────
export const PRESETS: Record<string, FilterData> = {
  gem: {
    liquidityMin: 3000,
    volumeMin: 1000,
    ageMaxJam: 24,
    delta1jMin: 0,
    txnMin: 10,
    mcapMax: 2000000,
    liqMax: 2000000,
    riskLevel: 'ALL',
  },
  safe: {
    liquidityMin: 30000,
    volumeMin: 10000,
    ageMaxJam: 72,
    delta1jMin: 3,
    txnMin: 100,
    mcapMax: 10000000,
    liqMax: 10000000,
    riskLevel: 'LOW',
  },
  degen: {
    liquidityMin: 500,
    volumeMin: 100,
    ageMaxJam: 1,
    delta1jMin: 0,
    txnMin: 0,
    mcapMax: 500000,
    liqMax: 500000,
    riskLevel: 'ALL',
  },
  narrative: {
    liquidityMin: 1000,
    volumeMin: 500,
    ageMaxJam: 48,
    delta1jMin: 0,
    txnMin: 5,
    mcapMax: 5000000,
    liqMax: 5000000,
    riskLevel: 'ALL',
  },
  custom: {
    liquidityMin: 0,
    volumeMin: 0,
    ageMaxJam: 168,
    delta1jMin: -100,
    txnMin: 0,
    mcapMax: 0,
    liqMax: 0,
    riskLevel: 'ALL',
  },
};

// ─── Slippage options ─────────────────────────────────────────────────────────
export const SLIPPAGE_OPTIONS = [0.5, 1, 2, 3, 5];

// ─── Burn liquidity constants ─────────────────────────────────────────────────
// EXPLORER_BASE_URL removed — use explorerTxUrl(sig, network) from src/lib/explorer.ts
export const BURN_LIQUIDITY_CONFIG = {
  SUPPORTED_DEXES: ['Raydium', 'Meteora', 'Orca', 'Jupiter'],
  BURN_WARNINGS: [
    'THIS ACTION IS IRREVERSIBLE',
    'You will lose all LP tokens permanently',
    'Future fees cannot be claimed',
    'Token supply will become more scarce',
  ],
  MIN_BURN_AMOUNT: 0.000001,
};

// ─── REMOVED ──────────────────────────────────────────────────────────────────
// PLATFORM_FEE_WALLET — use getPlatformFeeWallet() or clientEnv.NEXT_PUBLIC_PLATFORM_FEE_WALLET
// API_PUMPFUN_GRADUATED — was identical to API_LATEST_PROFILES (GH-F06); removed
// COLORS — was not used by any component; color tokens live in tailwind.config.js / design system
// BURN_LIQUIDITY_CONFIG.EXPLORER_BASE_URL — use explorerTxUrl() from src/lib/explorer.ts
