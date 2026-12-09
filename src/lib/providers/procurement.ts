/**
 * Provider procurement config schema for GEM HUNTER.
 *
 * This module defines the data model for tracking which external data providers
 * are in use, their licensing terms, budget caps, and approval state.
 *
 * SAFETY: Nothing in this module triggers automatic spending, renewal, or
 * billing. All procurement decisions require explicit owner/admin approval.
 *
 * Usage: import { ProviderProcurementConfig, ProcurementRegistry } and use
 * procurementDefaults.ts for the registry of currently-used providers.
 */

// ---------------------------------------------------------------------------
// Enums
// ---------------------------------------------------------------------------

export type ProviderApprovalState = 'approved' | 'pending' | 'rejected' | 'expired';

/**
 * Data rights granted by the provider's terms of service.
 * Always verify against current provider terms — terms change.
 */
export type DataRights =
  | 'internal-use'
  | 'commercial-display'
  | 'redistribution'
  | 'caching-allowed'
  | 'unknown';

// ---------------------------------------------------------------------------
// Config shape
// ---------------------------------------------------------------------------

export interface ProviderProcurementConfig {
  /** Must match the id in ProviderConfig (registry.ts). */
  providerId: string;
  /** Human-readable name of the plan or tier being tracked. */
  planName: string;
  /** Cost tier classification. */
  tier: 'free' | 'paid-basic' | 'paid-pro' | 'paid-enterprise';
  /** Monthly cost in USD. 0 for free tiers. */
  monthlyCostUsd: number;
  /** Annual cost if billed yearly. Omit for free or month-to-month plans. */
  annualCostUsd?: number;
  /** Chain identifiers supported by this plan (e.g. ['solana', 'evm']). */
  supportedChains: string[];
  /** Domain keys supported (e.g. ['market', 'token', 'defi']). */
  supportedDomains: string[];
  /** Maximum API requests per day, if applicable. */
  requestQuotaPerDay?: number;
  /** Maximum API requests per month, if applicable. */
  requestQuotaPerMonth?: number;
  /** Rate limit enforced by the provider. */
  rateLimit?: { requestsPerMinute: number };
  /**
   * Data rights granted under this plan's terms of service.
   * Treat 'unknown' as the most restrictive until manually reviewed.
   */
  dataRights: DataRights[];
  /**
   * How long (in hours) the provider's terms allow caching their data.
   * Omit if unknown or if the provider does not specify.
   */
  cachingPolicyHours?: number;
  /**
   * Expected data quality improvement if upgrading from a lower tier.
   * 'unknown' means no data is available to assess.
   */
  qualityDelta: 'high' | 'medium' | 'low' | 'unknown';
  /** Provider to fall back to if this one fails. */
  fallbackProviderId?: string;
  /**
   * Maximum monthly spend allowed for this provider. The system must NEVER
   * exceed this automatically — owner must manually approve any increase.
   */
  monthlyBudgetCapUsd: number;
  /** Current lifecycle state of the procurement. */
  approvalState: ProviderApprovalState;
  /** Name or identifier of the person who approved this entry. */
  approvedBy?: string;
  /** ISO 8601 date string of approval (e.g. '2025-01-01'). */
  approvalDate?: string;
  /** ISO 8601 date string when the plan or approval expires. */
  renewalDate?: string;
  /** Free-form notes (terms review status, limitations, etc.). */
  notes?: string;
}

// ---------------------------------------------------------------------------
// Registry
// ---------------------------------------------------------------------------

export interface ProcurementRegistry {
  providers: ProviderProcurementConfig[];
  /** ISO 8601 datetime string of when this registry was last updated. */
  lastUpdated: string;
}
