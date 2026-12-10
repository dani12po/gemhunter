// Core AI type definitions for GEM HUNTER Native AI module.
// ZERO external AI library dependencies — all inference via fetch() only.

/**
 * AI plan identifier used throughout the AI subsystem.
 * Still includes legacy names ('starter', 'elite') for backward compatibility
 * with existing rate-limiter, verifier, and test code.
 * New code should use PlanId from subscription/types instead.
 *
 * @see PlanId in src/lib/subscription/types.ts for the canonical set.
 */
export type AiPlan = 'free' | 'starter' | 'pro' | 'elite';

/**
 * Alias to make AiPlan interchangeable with the canonical PlanId type.
 * Once all callers migrate from 'starter'/'elite' to 'intro'/'premium',
 * this alias will be tightened to match PlanId exactly.
 *
 * import type { PlanId } from '../subscription/types';
 * export type AiPlan = PlanId;  ← future state after full migration
 */
// Note: AiPlan is intentionally not yet narrowed to PlanId — deferred to
// a later migration pass once the subscription contract is deployed.

export interface AiRequestContext {
  plan: AiPlan;
  walletAddress?: string; // for rate limiting only — NEVER sent to model
  requestId: string;
}

export interface AiEvidence {
  source: string;
  observedAt: number;
  data: Record<string, unknown>;
}

export interface AiResponse {
  text: string;
  evidences: AiEvidence[];
  confidence: 'high' | 'medium' | 'low';
  isModelGenerated: boolean; // false = deterministic fallback
  modelId?: string;
  warnings: string[];
  tokensUsed?: number;
  /** Optional: request correlation ID (populated by the analyze route). */
  requestId?: string;
  /** Optional: disclaimer text — always included in .text; also available as a typed field for renderers that want to strip it from .text. */
  disclaimer?: string;
  /** Optional: epoch ms when this response was generated. */
  generatedAt?: number;
  /** Server-side daily AI quota remaining AFTER this request (not approximated locally). */
  quotaRemaining?: number;
  /** Epoch ms when the daily quota resets (UTC midnight). */
  quotaResetAt?: number;
  /**
   * List of evidence source ids included in the prompt (provenance tracing).
   * Present when real server-side evidence was fetched.
   */
  evidenceSources?: string[];
  /** Prompt schema version — incremented when the prompt structure changes. */
  promptVersion?: string;
}

export interface AiCapabilities {
  mode: 'server' | 'local' | 'offline';
  modelId: string | null;
  maxContextTokens: number;
  status: 'ready' | 'loading' | 'unavailable';
  unavailableReason?: string;
}
