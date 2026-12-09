/**
 * Default procurement entries for the free/public providers currently in use
 * by GEM HUNTER.
 *
 * These entries document the providers already integrated — DexScreener,
 * Solana RPC, Jupiter, and Raydium — all of which are free tiers.
 *
 * IMPORTANT:
 * - Terms and data rights noted here are UNVERIFIED as of the audit date.
 *   Each entry requires manual review against current provider terms before
 *   commercial use.
 * - No paid providers are listed. Add paid entries only after owner approval.
 * - monthlyCostUsd: 0 for all entries — these are free-tier providers.
 * - monthlyBudgetCapUsd: 0 — no spend authorised without explicit approval.
 *
 * SAFETY: This file does not trigger any purchase, billing, or spending.
 */

import type { ProviderProcurementConfig, ProcurementRegistry } from './procurement';

// ---------------------------------------------------------------------------
// Free provider entries
// ---------------------------------------------------------------------------

const DEXSCREENER: ProviderProcurementConfig = {
  providerId: 'dexscreener',
  planName: 'DexScreener Public API (free)',
  tier: 'free',
  monthlyCostUsd: 0,
  supportedChains: ['solana', 'evm', 'sui', 'ton'],
  supportedDomains: ['market', 'token'],
  rateLimit: { requestsPerMinute: 300 },
  dataRights: ['commercial-display'],
  // DexScreener public API does not publish a caching policy; omit until reviewed.
  cachingPolicyHours: undefined,
  qualityDelta: 'unknown',
  fallbackProviderId: 'raydium',
  monthlyBudgetCapUsd: 0,
  approvalState: 'approved',
  approvedBy: 'system-default',
  approvalDate: '2025-01-01',
  notes:
    'Terms unverified as of audit date, requires manual review. ' +
    'commercial-display right assumed from public API accessibility; ' +
    'redistribution rights NOT granted without explicit license review. ' +
    'Terms URL: https://dexscreener.com/terms',
};

const SOLANA_RPC: ProviderProcurementConfig = {
  providerId: 'solana-rpc',
  planName: 'Solana Public RPC (free)',
  tier: 'free',
  monthlyCostUsd: 0,
  supportedChains: ['solana'],
  supportedDomains: ['chain', 'token', 'risk'],
  // Public RPC has no documented rate limit; treated conservatively.
  dataRights: ['internal-use'],
  cachingPolicyHours: undefined,
  qualityDelta: 'unknown',
  monthlyBudgetCapUsd: 0,
  approvalState: 'approved',
  approvedBy: 'system-default',
  approvalDate: '2025-01-01',
  notes:
    'Terms unverified as of audit date, requires manual review. ' +
    'Standard RPC terms apply — internal-use only assumed until reviewed. ' +
    'High traffic usage requires a paid RPC key (e.g. Helius, QuickNode). ' +
    'Terms URL: https://docs.solana.com/api',
};

const JUPITER: ProviderProcurementConfig = {
  providerId: 'jupiter',
  planName: 'Jupiter Public API (free)',
  tier: 'free',
  monthlyCostUsd: 0,
  supportedChains: ['solana'],
  supportedDomains: ['market', 'swap'],
  rateLimit: { requestsPerMinute: 60 },
  dataRights: ['internal-use'],
  cachingPolicyHours: undefined,
  qualityDelta: 'unknown',
  monthlyBudgetCapUsd: 0,
  approvalState: 'approved',
  approvedBy: 'system-default',
  approvalDate: '2025-01-01',
  notes:
    'Terms unverified as of audit date, requires manual review. ' +
    'Free for swap routing integration; commercial-display and redistribution rights ' +
    'require explicit license review before use. ' +
    'Docs URL: https://station.jup.ag/docs',
};

const RAYDIUM: ProviderProcurementConfig = {
  providerId: 'raydium',
  planName: 'Raydium Public API + Open-Source SDK (free)',
  tier: 'free',
  monthlyCostUsd: 0,
  supportedChains: ['solana'],
  supportedDomains: ['market', 'swap'],
  rateLimit: { requestsPerMinute: 60 },
  // SDK is open source; API data rights require review.
  dataRights: ['internal-use'],
  cachingPolicyHours: undefined,
  qualityDelta: 'unknown',
  fallbackProviderId: 'dexscreener',
  monthlyBudgetCapUsd: 0,
  approvalState: 'approved',
  approvedBy: 'system-default',
  approvalDate: '2025-01-01',
  notes:
    'Terms unverified as of audit date, requires manual review. ' +
    'SDK is open source (see package license). Public API data rights require ' +
    'explicit review before redistribution. ' +
    'Docs URL: https://docs.raydium.io',
};

// ---------------------------------------------------------------------------
// Registry export
// ---------------------------------------------------------------------------

export const DEFAULT_PROCUREMENT_REGISTRY: ProcurementRegistry = {
  providers: [DEXSCREENER, SOLANA_RPC, JUPITER, RAYDIUM],
  lastUpdated: '2025-01-01T00:00:00Z',
};
