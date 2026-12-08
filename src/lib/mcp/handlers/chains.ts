// MCP handler: chains namespace
// Handles: chains.list_supported

import { randomUUID } from 'crypto';
import type { McpRequest, McpResponse } from '../types';
import { getSupportedChains } from '../../chain/registry';

export async function handleChains(req: McpRequest): Promise<McpResponse> {
  const requestId = randomUUID();

  if (req.tool === 'chains.list_supported') {
    const chains = getSupportedChains().map((c) => ({
      chainId: c.chainId,
      label: c.label,
      namespace: c.namespace,
      nativeCurrency: c.nativeCurrency,
      explorerUrl: c.explorerUrl,
      status: c.status,
      supportsDiscover: c.supportsDiscover,
      supportsSwap: c.supportsSwap,
      supportsRiskAnalysis: c.supportsRiskAnalysis,
      supportsSmartMoney: c.supportsSmartMoney,
    }));

    return {
      tool: req.tool,
      success: true,
      data: chains,
      metadata: {
        requestId,
        timestamp: Date.now(),
        provenance: 'chain-registry',
      },
    };
  }

  return {
    tool: req.tool,
    success: false,
    error: { code: 'TOOL_NOT_FOUND', message: `Unknown chains tool: ${req.tool}` },
    metadata: { requestId, timestamp: Date.now() },
  };
}
