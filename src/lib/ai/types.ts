// Core AI type definitions for GEM HUNTER Native AI module.
// ZERO external AI library dependencies — all inference via fetch() only.

export type AiPlan = 'free' | 'starter' | 'pro' | 'elite';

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
}

export interface AiCapabilities {
  mode: 'server' | 'local' | 'offline';
  modelId: string | null;
  maxContextTokens: number;
  status: 'ready' | 'loading' | 'unavailable';
  unavailableReason?: string;
}
