// MCP (Model Context Protocol) core type definitions for GEM HUNTER.
// Transport: plain HTTP JSON — no @modelcontextprotocol/sdk dependency.
// Request:  { tool, params, token, walletAddress }
// Response: { tool, success, data?, error?, metadata }

import type { AiPlan } from '../ai/types';

// ─── Tool names ───────────────────────────────────────────────────────────────

export type McpTool =
  | 'chains.list_supported'
  | 'tokens.search'
  | 'tokens.get_details'
  | 'tokens.get_risk_report'
  | 'tokens.compare'
  | 'wallet.get_public_balances'
  | 'wallet.get_public_activity'
  | 'scanner.get_new_pairs'
  | 'scanner.create_filter_preview'
  | 'swap.get_quote'
  | 'swap.simulate'
  | 'swap.prepare_transaction'
  | 'subscription.get_entitlement'
  | 'subscription.get_quota'
  | 'market.get_overview'
  | 'smart_money.get_signals'
  | 'portfolio.get_public_snapshot'
  | 'bridge.get_quote'
  | 'bridge.simulate'
  | 'alerts.validate_rule';

// ─── Tool classification ───────────────────────────────────────────────────────

/** read = fetches data only; prepare = builds an unsigned transaction; simulate = dry-run */
export type McpRiskClass = 'read' | 'prepare' | 'simulate';

// ─── Error codes ──────────────────────────────────────────────────────────────

export type McpErrorCode =
  | 'AUTH_REQUIRED'
  | 'AUTH_INVALID'
  | 'PLAN_REQUIRED'
  | 'QUOTA_EXCEEDED'
  | 'TOOL_NOT_FOUND'
  | 'NOT_SUPPORTED'
  | 'INVALID_PARAMS'
  | 'UPSTREAM_ERROR'
  | 'RATE_LIMITED'
  | 'INTERNAL_ERROR';

// ─── Tool definition ─────────────────────────────────────────────────────────

export interface McpToolDefinition {
  name: McpTool;
  description: string;
  riskClass: McpRiskClass;
  /** Minimum subscription plan required to call this tool. */
  minPlan: AiPlan;
  /** MCP quota units consumed per successful call. */
  quotaCost: number;
  timeoutMs: number;
  /** True only if the tool modifies external state (none should, by design). */
  sideEffects: boolean;
  /** JSON Schema object for request params. */
  inputSchema: Record<string, unknown>;
  /** JSON Schema object for the data field in the response. */
  outputSchema: Record<string, unknown>;
  /** False = stub — returns NOT_SUPPORTED error immediately. */
  supported: boolean;
}

// ─── Request / Response ───────────────────────────────────────────────────────

export interface McpRequest {
  tool: McpTool;
  params: Record<string, unknown>;
  /** Verified wallet address — set by the route after auth. Used for quota keying only. */
  walletAddress: string;
  /** Verified plan — extracted from the entitlement proof. */
  plan: AiPlan;
}

export interface McpResponse {
  tool: McpTool;
  success: boolean;
  data?: unknown;
  error?: {
    code: McpErrorCode;
    message: string;
    /** Seconds until quota resets; present on QUOTA_EXCEEDED and RATE_LIMITED. */
    retryAfter?: number;
    /** Present on PLAN_REQUIRED and QUOTA_EXCEEDED. */
    upgradeUrl?: string;
  };
  metadata: {
    requestId: string;
    timestamp: number;      // Unix ms
    chain?: string;
    provenance?: string;    // data source name
    staleness?: number;     // age of data in ms
    quotaRemaining?: number;
    quotaResetAt?: number;  // Unix ms
  };
}
