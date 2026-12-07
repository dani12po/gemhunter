// MCP handler: tokens namespace
// Handles: tokens.search, tokens.get_details, tokens.get_risk_report, tokens.compare

import { randomUUID } from 'crypto';
import type { McpRequest, McpResponse } from '../types';
import { getSolanaAdapter } from '../../chain/solana';
import { assetId } from '../../chain/types';
import { CHAIN_IDS } from '../../chain/types';
import { sanitizeMcpOutput } from '../sanitizer';

const SOLANA_ADDRESS_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

function invalidParams(tool: McpRequest['tool'], message: string): McpResponse {
  return {
    tool,
    success: false,
    error: { code: 'INVALID_PARAMS', message },
    metadata: { requestId: randomUUID(), timestamp: Date.now() },
  };
}

function upstreamError(tool: McpRequest['tool'], message: string): McpResponse {
  return {
    tool,
    success: false,
    error: { code: 'UPSTREAM_ERROR', message },
    metadata: { requestId: randomUUID(), timestamp: Date.now() },
  };
}

export async function handleTokens(req: McpRequest): Promise<McpResponse> {
  const requestId = randomUUID();
  const adapter = getSolanaAdapter('mainnet-beta');

  // ── tokens.search ──────────────────────────────────────────────────────────
  if (req.tool === 'tokens.search') {
    const query = req.params.query;
    if (typeof query !== 'string' || query.trim() === '') {
      return invalidParams(req.tool, 'params.query must be a non-empty string');
    }
    const sanitizedQuery = query.slice(0, 200).toLowerCase();
    const limit = typeof req.params.limit === 'number'
      ? Math.min(Math.max(Math.floor(req.params.limit), 1), 20)
      : 10;

    try {
      const pairs = await adapter.discoverPairs({ limit: 100 });
      const filtered = pairs
        .filter(p =>
          p.baseAsset.address.toLowerCase().includes(sanitizedQuery) ||
          p.pairAddress.toLowerCase().includes(sanitizedQuery),
        )
        .slice(0, limit);

      return {
        tool: req.tool,
        success: true,
        data: sanitizeMcpOutput(filtered),
        metadata: {
          requestId,
          timestamp: Date.now(),
          provenance: 'dexscreener',
          chain: CHAIN_IDS.SOLANA_MAINNET,
        },
      };
    } catch (e) {
      return upstreamError(req.tool, e instanceof Error ? e.message : 'discoverPairs failed');
    }
  }

  // ── tokens.get_details ─────────────────────────────────────────────────────
  if (req.tool === 'tokens.get_details') {
    const address = req.params.address;
    if (typeof address !== 'string' || !SOLANA_ADDRESS_RE.test(address)) {
      return invalidParams(req.tool, 'params.address must be a valid Solana base58 address');
    }

    try {
      const asset = assetId(CHAIN_IDS.SOLANA_MAINNET, address);
      const [metadata, market] = await Promise.all([
        adapter.getTokenMetadata(asset),
        adapter.getMarketData(asset),
      ]);

      return {
        tool: req.tool,
        success: true,
        data: sanitizeMcpOutput({ metadata, market }),
        metadata: {
          requestId,
          timestamp: Date.now(),
          provenance: 'dexscreener',
          chain: CHAIN_IDS.SOLANA_MAINNET,
        },
      };
    } catch (e) {
      return upstreamError(req.tool, e instanceof Error ? e.message : 'getTokenMetadata failed');
    }
  }

  // ── tokens.get_risk_report ─────────────────────────────────────────────────
  if (req.tool === 'tokens.get_risk_report') {
    const address = req.params.address;
    if (typeof address !== 'string' || !SOLANA_ADDRESS_RE.test(address)) {
      return invalidParams(req.tool, 'params.address must be a valid Solana base58 address');
    }

    try {
      const asset = assetId(CHAIN_IDS.SOLANA_MAINNET, address);
      const report = await adapter.getRiskData(asset);

      return {
        tool: req.tool,
        success: true,
        data: sanitizeMcpOutput(report),
        metadata: {
          requestId,
          timestamp: Date.now(),
          provenance: 'solana-rpc',
          chain: CHAIN_IDS.SOLANA_MAINNET,
        },
      };
    } catch (e) {
      return upstreamError(req.tool, e instanceof Error ? e.message : 'getRiskData failed');
    }
  }

  // ── tokens.compare ─────────────────────────────────────────────────────────
  if (req.tool === 'tokens.compare') {
    const addresses = req.params.addresses;
    if (!Array.isArray(addresses) || addresses.length < 2 || addresses.length > 5) {
      return invalidParams(req.tool, 'params.addresses must be an array of 2–5 Solana addresses');
    }
    for (const addr of addresses) {
      if (typeof addr !== 'string' || !SOLANA_ADDRESS_RE.test(addr)) {
        return invalidParams(req.tool, `Invalid address: ${String(addr)}`);
      }
    }

    try {
      const results: unknown[] = [];
      for (const address of addresses as string[]) {
        const asset = assetId(CHAIN_IDS.SOLANA_MAINNET, address);
        const [metadata, market] = await Promise.all([
          adapter.getTokenMetadata(asset),
          adapter.getMarketData(asset),
        ]);
        results.push({ metadata, market });
      }

      return {
        tool: req.tool,
        success: true,
        data: sanitizeMcpOutput(results),
        metadata: {
          requestId,
          timestamp: Date.now(),
          provenance: 'dexscreener',
          chain: CHAIN_IDS.SOLANA_MAINNET,
        },
      };
    } catch (e) {
      return upstreamError(req.tool, e instanceof Error ? e.message : 'tokens.compare failed');
    }
  }

  return {
    tool: req.tool,
    success: false,
    error: { code: 'TOOL_NOT_FOUND', message: `Unknown tokens tool: ${req.tool}` },
    metadata: { requestId, timestamp: Date.now() },
  };
}
