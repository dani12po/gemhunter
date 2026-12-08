// MCP handler: scanner namespace
// Handles: scanner.get_new_pairs, scanner.create_filter_preview
// Sanitization is applied once by the route at step 13 — not per handler.

import { randomUUID } from 'crypto';
import type { McpRequest, McpResponse } from '../types';
import { getSolanaAdapter } from '../../chain/solana';

export async function handleScanner(req: McpRequest): Promise<McpResponse> {
  const requestId = randomUUID();
  const adapter = getSolanaAdapter('mainnet-beta');

  // ── scanner.get_new_pairs ──────────────────────────────────────────────────
  if (req.tool === 'scanner.get_new_pairs') {
    const minLiquidityUsd =
      typeof req.params.minLiquidityUsd === 'number' ? req.params.minLiquidityUsd : undefined;
    const limit =
      typeof req.params.limit === 'number'
        ? Math.min(Math.max(Math.floor(req.params.limit), 1), 50)
        : 20;

    try {
      const pairs = await adapter.discoverPairs({ minLiquidityUsd, limit });

      return {
        tool: req.tool,
        success: true,
        data: pairs,
        metadata: {
          requestId,
          timestamp: Date.now(),
          provenance: 'dexscreener',
        },
      };
    } catch (e) {
      return {
        tool: req.tool,
        success: false,
        error: {
          code: 'UPSTREAM_ERROR',
          message: e instanceof Error ? e.message : 'discoverPairs failed',
        },
        metadata: { requestId, timestamp: Date.now() },
      };
    }
  }

  // ── scanner.create_filter_preview ──────────────────────────────────────────
  if (req.tool === 'scanner.create_filter_preview') {
    const filters = req.params.filters;
    if (typeof filters !== 'object' || filters === null || Array.isArray(filters)) {
      return {
        tool: req.tool,
        success: false,
        error: { code: 'INVALID_PARAMS', message: 'params.filters must be an object' },
        metadata: { requestId, timestamp: Date.now() },
      };
    }

    const f = filters as Record<string, unknown>;

    // Validate numeric filter values
    for (const key of ['minLiquidityUsd', 'maxAgeDays', 'minVolume24hUsd', 'limit']) {
      if (key in f && typeof f[key] !== 'number') {
        return {
          tool: req.tool,
          success: false,
          error: { code: 'INVALID_PARAMS', message: `filters.${key} must be a number` },
          metadata: { requestId, timestamp: Date.now() },
        };
      }
      if (key in f && typeof f[key] === 'number' && (f[key] as number) < 0) {
        return {
          tool: req.tool,
          success: false,
          error: { code: 'INVALID_PARAMS', message: `filters.${key} must be non-negative` },
          metadata: { requestId, timestamp: Date.now() },
        };
      }
    }

    const minLiquidityUsd = typeof f.minLiquidityUsd === 'number' ? f.minLiquidityUsd : undefined;
    const limit = typeof f.limit === 'number' ? Math.min(Math.max(Math.floor(f.limit), 1), 50) : 20;

    try {
      const pairs = await adapter.discoverPairs({ minLiquidityUsd, limit });

      return {
        tool: req.tool,
        success: true,
        data: pairs,
        metadata: {
          requestId,
          timestamp: Date.now(),
          provenance: 'dexscreener',
        },
      };
    } catch (e) {
      return {
        tool: req.tool,
        success: false,
        error: {
          code: 'UPSTREAM_ERROR',
          message: e instanceof Error ? e.message : 'discoverPairs failed',
        },
        metadata: { requestId, timestamp: Date.now() },
      };
    }
  }

  return {
    tool: req.tool,
    success: false,
    error: { code: 'TOOL_NOT_FOUND', message: `Unknown scanner tool: ${req.tool}` },
    metadata: { requestId, timestamp: Date.now() },
  };
}
