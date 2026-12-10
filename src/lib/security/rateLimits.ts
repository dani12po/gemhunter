/**
 * RATE_LIMITS — single source of truth for all route rate limits.
 *
 * Keys follow the pattern: `<route-segment>:<dimension>`.
 * Values: { max: requests, windowMs: sliding window length in ms }.
 */

export interface RateLimitConfig {
  max: number;
  windowMs: number;
}

/** Named rate-limit configs used across all API routes. */
export const RATE_LIMITS: Record<string, RateLimitConfig> = {
  // Auth endpoints
  'auth/challenge': { max: 20, windowMs: 60_000 },
  'auth/session': { max: 10, windowMs: 60_000 },

  // Jupiter proxy
  'jupiter/quote': { max: 60, windowMs: 60_000 },
  'jupiter/swap': { max: 30, windowMs: 60_000 },

  // Upload
  'upload': { max: 10, windowMs: 60_000 },

  // Subscription
  'subscription/verify': { max: 20, windowMs: 60_000 },

  // MCP
  'mcp/call:wallet': { max: 60, windowMs: 60_000 },
  'mcp/call:ip': { max: 100, windowMs: 60_000 },
  'mcp/nonce': { max: 20, windowMs: 60_000 },

  // Market data
  'market/new': { max: 100, windowMs: 60_000 },
  'market/token': { max: 200, windowMs: 60_000 },
  'market/summary': { max: 60, windowMs: 60_000 },
  'market/history': { max: 60, windowMs: 60_000 },
  'market/liquidity': { max: 60, windowMs: 60_000 },

  // Wallet
  'wallet/address': { max: 20, windowMs: 60_000 },

  // Terminal panels (P05)
  'terminal/holders': { max: 30, windowMs: 60_000 },
  'terminal/whales': { max: 30, windowMs: 60_000 },

  // AI
  'ai/analyze': { max: 30, windowMs: 60_000 },
  'ai/inference': { max: 10, windowMs: 60_000 },

  // Trial engine (P06)
  'trial/consume': { max: 20, windowMs: 60_000 },

  // CSP report (strict to prevent flooding)
  'csp-report': { max: 20, windowMs: 60_000 },
};
