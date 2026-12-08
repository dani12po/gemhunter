/**
 * Per-plan daily quota limits — single source of truth.
 * Safe to import from both server and client code (plain constants only).
 * Used by the AI rate limiter, the MCP quota manager, and the pricing UI.
 */
import type { AiPlan } from './ai/types';

export const AI_DAILY_QUOTAS: Record<AiPlan, number> = {
  free: 3,
  starter: 20,
  pro: 100,
  elite: 400,
};

export const MCP_DAILY_QUOTAS: Record<AiPlan, number> = {
  free: 10,
  starter: 100,
  pro: 1000,
  elite: 5000,
};
