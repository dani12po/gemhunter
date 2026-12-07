// MCP handler: subscription namespace
// Handles: subscription.get_entitlement, subscription.get_quota

import { randomUUID } from 'crypto';
import type { McpRequest, McpResponse } from '../types';
import { mcpQuotaManager } from '../quota';
import { checkQuota, DAILY_QUOTAS } from '../../ai/rateLimiter';

// AI_DAILY_LIMITS is sourced from rateLimiter.ts (single source of truth).

export async function handleSubscription(req: McpRequest): Promise<McpResponse> {
  const requestId = randomUUID();

  // ── subscription.get_entitlement ───────────────────────────────────────────
  if (req.tool === 'subscription.get_entitlement') {
    // Plan was already verified from the entitlement proof in the call route.
    return {
      tool: req.tool,
      success: true,
      data: {
        plan: req.plan,
        walletAddress: req.walletAddress,
        source: 'mcp_token',
      },
      metadata: {
        requestId,
        timestamp: Date.now(),
        provenance: 'entitlement-proof',
      },
    };
  }

  // ── subscription.get_quota ─────────────────────────────────────────────────
  if (req.tool === 'subscription.get_quota') {
    const mcpStatus = mcpQuotaManager.getStatus(req.walletAddress, req.plan);
    const aiStatus = checkQuota(
      { plan: req.plan, requestId },
      req.walletAddress,
    );

    return {
      tool: req.tool,
      success: true,
      data: {
        plan: req.plan,
        mcpCallsPerDay: mcpStatus.limit,
        mcpUsed: mcpStatus.limit - mcpStatus.remaining,
        mcpRemaining: mcpStatus.remaining,
        mcpResetAt: mcpStatus.resetAt,
        aiCallsPerDay: DAILY_QUOTAS[req.plan],
        aiRemaining: aiStatus.remaining,
      },
      metadata: {
        requestId,
        timestamp: Date.now(),
        provenance: 'quota-manager',
        quotaRemaining: mcpStatus.remaining,
        quotaResetAt: mcpStatus.resetAt,
      },
    };
  }

  return {
    tool: req.tool,
    success: false,
    error: { code: 'TOOL_NOT_FOUND', message: `Unknown subscription tool: ${req.tool}` },
    metadata: { requestId, timestamp: Date.now() },
  };
}
