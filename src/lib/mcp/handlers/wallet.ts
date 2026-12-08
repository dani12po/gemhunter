// MCP handler: wallet namespace
// Handles: wallet.get_public_balances, wallet.get_public_activity
// Sanitization is applied once by the route at step 13 — not per handler.

import { randomUUID } from 'crypto';
import type { McpRequest, McpResponse } from '../types';
import { getSolanaAdapter } from '../../chain/solana';

const SOLANA_ADDRESS_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

export async function handleWallet(req: McpRequest): Promise<McpResponse> {
  const requestId = randomUUID();
  const adapter = getSolanaAdapter('mainnet-beta');

  // ── wallet.get_public_balances ─────────────────────────────────────────────
  if (req.tool === 'wallet.get_public_balances') {
    const address = req.params.address;
    if (typeof address !== 'string' || !SOLANA_ADDRESS_RE.test(address)) {
      return {
        tool: req.tool,
        success: false,
        error: {
          code: 'INVALID_PARAMS',
          message: 'params.address must be a valid Solana base58 address',
        },
        metadata: { requestId, timestamp: Date.now() },
      };
    }

    try {
      const [nativeBalance, tokens] = await Promise.all([
        adapter.getNativeBalance(address),
        adapter.getTokenBalances(address),
      ]);

      return {
        tool: req.tool,
        success: true,
        data: { nativeBalance, tokens },
        metadata: {
          requestId,
          timestamp: Date.now(),
          provenance: 'solana-rpc',
        },
      };
    } catch (e) {
      return {
        tool: req.tool,
        success: false,
        error: {
          code: 'UPSTREAM_ERROR',
          message: e instanceof Error ? e.message : 'getTokenBalances failed',
        },
        metadata: { requestId, timestamp: Date.now() },
      };
    }
  }

  // ── wallet.get_public_activity ─────────────────────────────────────────────
  if (req.tool === 'wallet.get_public_activity') {
    const address = req.params.address;
    if (typeof address !== 'string' || !SOLANA_ADDRESS_RE.test(address)) {
      return {
        tool: req.tool,
        success: false,
        error: {
          code: 'INVALID_PARAMS',
          message: 'params.address must be a valid Solana base58 address',
        },
        metadata: { requestId, timestamp: Date.now() },
      };
    }

    // Historical activity indexing is not yet available.
    // The tool is supported but returns empty data with an explanatory note.
    return {
      tool: req.tool,
      success: true,
      data: {
        transactions: [],
        note: 'Historical activity indexing not yet available for this chain',
      },
      metadata: {
        requestId,
        timestamp: Date.now(),
        provenance: 'solana-rpc',
      },
    };
  }

  return {
    tool: req.tool,
    success: false,
    error: { code: 'TOOL_NOT_FOUND', message: `Unknown wallet tool: ${req.tool}` },
    metadata: { requestId, timestamp: Date.now() },
  };
}
