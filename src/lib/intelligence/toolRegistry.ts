/**
 * Unified Tool Registry for GEM HUNTER.
 *
 * Single source of truth for all intelligence tools across Web, API, MCP, and AI.
 * Status is based on audit of actual handler implementations (see Phase 06 report).
 *
 * RULE: status must reflect the actual implementation — not aspirational claims.
 */

import type { AiPlan } from '../ai/types';

export type ToolRiskClass = 'read' | 'prepare' | 'simulate';
export type ToolStatus = 'implemented' | 'partial' | 'unsupported' | 'deprecated';

export interface IntelligenceTool {
  id: string;
  name: string;
  description: string;
  riskClass: ToolRiskClass;
  requiredPlan: AiPlan;
  quotaCost: number;
  timeoutMs: number;
  status: ToolStatus;
  /**
   * Chains this tool supports. Use ['*'] for chain-agnostic tools.
   * Use specific chain ids (e.g. ['solana']) for chain-specific tools.
   */
  supportedChains: string[];
  inputSchema: Record<string, unknown>;
  outputSchema: Record<string, unknown>;
  /**
   * Reference to the service handler function.
   * Format: '<namespace>.<function>' — matches actual service module exports.
   */
  handlerRef: string;
}

// ---------------------------------------------------------------------------
// Registry
// ---------------------------------------------------------------------------

/**
 * Audit basis (FASE 06):
 * - chains.list_supported: handler returns static chain registry → implemented
 * - market.get_overview: catalogue.supported=false, no handler → partial (Solana only via scanner)
 * - tokens.search: handler in tokens.ts uses discoverPairs filter → partial (Solana only)
 * - tokens.get_details: handler calls getTokenMetadata + getMarketData → partial (Solana only)
 * - tokens.get_risk_report: handler calls getRiskData; missing liquidity lock evidence → partial
 * - tokens.compare: handler iterates getTokenMetadata per address → partial (Solana only)
 * - wallet.get_public_balances: handler calls getNativeBalance + getTokenBalances → partial (Solana only)
 * - wallet.get_public_activity: returns empty []  with note → partial (Solana, limited data)
 * - scanner.get_new_pairs: handler calls discoverPairs → implemented (Solana only)
 * - scanner.create_filter_preview: handler calls discoverPairs with filters → implemented (Solana only)
 * - swap.get_quote: handler calls Jupiter quote API → implemented (Solana only)
 * - swap.simulate: handler returns NOT_SUPPORTED (not in switch) → partial (quota not available)
 * - swap.prepare_transaction: handler calls buildSwap → partial (quota not enforced fully)
 * - subscription.get_entitlement: handler returns entitlement from request plan → partial (mock mode)
 * - subscription.get_quota: handler calls mcpQuotaManager.getStatus → implemented
 * - EVM/bridge/smart_money/portfolio/alerts: no handler → unsupported
 */
export const TOOL_REGISTRY: IntelligenceTool[] = [
  // ── Chain tools ────────────────────────────────────────────────────────────
  {
    id: 'chains.list_supported',
    name: 'chains.list_supported',
    description: 'Returns all chains supported by GEM HUNTER with their capabilities and status.',
    riskClass: 'read',
    requiredPlan: 'free',
    quotaCost: 1,
    timeoutMs: 5000,
    status: 'implemented',
    supportedChains: ['*'],
    inputSchema: { type: 'object', properties: {} },
    outputSchema: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          chainId: { type: 'string' },
          label: { type: 'string' },
          namespace: { type: 'string' },
          nativeCurrency: { type: 'object' },
          explorerUrl: { type: 'string' },
          status: { type: 'string' },
          supportsDiscover: { type: 'boolean' },
          supportsSwap: { type: 'boolean' },
          supportsRiskAnalysis: { type: 'boolean' },
          supportsSmartMoney: { type: 'boolean' },
        },
      },
    },
    handlerRef: 'chains.listSupported',
  },

  // ── Market tools ───────────────────────────────────────────────────────────
  {
    id: 'market.get_overview',
    name: 'market.get_overview',
    description: 'Get a market overview of recent pairs. Solana only.',
    riskClass: 'read',
    requiredPlan: 'starter',
    quotaCost: 2,
    timeoutMs: 10000,
    status: 'partial',
    supportedChains: ['solana'],
    inputSchema: { type: 'object', properties: {} },
    outputSchema: {
      type: 'object',
      properties: {
        tokens: { type: 'array' },
        summary: { type: 'object' },
      },
    },
    handlerRef: 'market.getOverview',
  },

  // ── Token tools ────────────────────────────────────────────────────────────
  {
    id: 'tokens.search',
    name: 'tokens.search',
    description:
      'Search for tokens by query string. Solana only — searches by address substring via DexScreener.',
    riskClass: 'read',
    requiredPlan: 'free',
    quotaCost: 2,
    timeoutMs: 10000,
    status: 'partial',
    supportedChains: ['solana'],
    inputSchema: {
      type: 'object',
      required: ['query'],
      properties: {
        query: { type: 'string', maxLength: 200 },
        chain: { type: 'string' },
        limit: { type: 'number', minimum: 1, maximum: 20 },
      },
    },
    outputSchema: {
      type: 'array',
      items: { type: 'object' },
    },
    handlerRef: 'tokens.search',
  },
  {
    id: 'tokens.get_details',
    name: 'tokens.get_details',
    description:
      'Get metadata and market data for a specific token by its mint address. Solana only.',
    riskClass: 'read',
    requiredPlan: 'free',
    quotaCost: 2,
    timeoutMs: 10000,
    status: 'partial',
    supportedChains: ['solana'],
    inputSchema: {
      type: 'object',
      required: ['address'],
      properties: {
        address: { type: 'string', description: 'Solana base58 mint address' },
        chain: { type: 'string' },
      },
    },
    outputSchema: {
      type: 'object',
      properties: {
        metadata: { type: 'object' },
        market: { type: 'object' },
      },
    },
    handlerRef: 'tokens.getDetails',
  },
  {
    id: 'tokens.get_risk_report',
    name: 'tokens.get_risk_report',
    description:
      'Get an on-chain risk report for a token. Solana only. Missing: liquidity lock evidence.',
    riskClass: 'read',
    requiredPlan: 'free',
    quotaCost: 5,
    timeoutMs: 15000,
    status: 'partial',
    supportedChains: ['solana'],
    inputSchema: {
      type: 'object',
      required: ['address'],
      properties: {
        address: { type: 'string' },
        chain: { type: 'string' },
      },
    },
    outputSchema: {
      type: 'object',
      properties: {
        overallSeverity: { type: 'string' },
        findings: { type: 'array' },
        generatedAt: { type: 'number' },
        sources: { type: 'array', items: { type: 'string' } },
      },
    },
    handlerRef: 'tokens.getRiskReport',
  },
  {
    id: 'tokens.compare',
    name: 'tokens.compare',
    description: 'Compare up to 5 tokens side-by-side (metadata + market data). Solana only.',
    riskClass: 'read',
    requiredPlan: 'starter',
    quotaCost: 10,
    timeoutMs: 20000,
    status: 'partial',
    supportedChains: ['solana'],
    inputSchema: {
      type: 'object',
      required: ['addresses'],
      properties: {
        addresses: { type: 'array', items: { type: 'string' }, minItems: 2, maxItems: 5 },
        chain: { type: 'string' },
      },
    },
    outputSchema: {
      type: 'array',
      items: { type: 'object' },
    },
    handlerRef: 'tokens.compare',
  },

  // ── Wallet tools ───────────────────────────────────────────────────────────
  {
    id: 'wallet.get_public_balances',
    name: 'wallet.get_public_balances',
    description: 'Get SOL and SPL token balances for a wallet address. Solana only.',
    riskClass: 'read',
    requiredPlan: 'starter',
    quotaCost: 3,
    timeoutMs: 10000,
    status: 'partial',
    supportedChains: ['solana'],
    inputSchema: {
      type: 'object',
      required: ['address'],
      properties: {
        address: { type: 'string', description: 'Solana wallet base58 address' },
      },
    },
    outputSchema: {
      type: 'object',
      properties: {
        nativeBalance: { type: 'string' },
        tokens: { type: 'array' },
      },
    },
    handlerRef: 'wallet.getPublicBalances',
  },
  {
    id: 'wallet.get_public_activity',
    name: 'wallet.get_public_activity',
    description:
      'Get recent public transaction activity for a wallet. Solana only. Activity indexing is limited.',
    riskClass: 'read',
    requiredPlan: 'starter',
    quotaCost: 5,
    timeoutMs: 15000,
    status: 'partial',
    supportedChains: ['solana'],
    inputSchema: {
      type: 'object',
      required: ['address'],
      properties: {
        address: { type: 'string' },
        limit: { type: 'number', minimum: 1, maximum: 50 },
      },
    },
    outputSchema: {
      type: 'object',
      properties: {
        transactions: { type: 'array' },
        note: { type: 'string' },
      },
    },
    handlerRef: 'wallet.getPublicActivity',
  },

  // ── Scanner tools ──────────────────────────────────────────────────────────
  {
    id: 'scanner.get_new_pairs',
    name: 'scanner.get_new_pairs',
    description: 'Discover newly listed token pairs on Solana DEXes via DexScreener.',
    riskClass: 'read',
    requiredPlan: 'free',
    quotaCost: 3,
    timeoutMs: 15000,
    status: 'implemented',
    supportedChains: ['solana'],
    inputSchema: {
      type: 'object',
      properties: {
        minLiquidityUsd: { type: 'number', minimum: 0 },
        limit: { type: 'number', minimum: 1, maximum: 50 },
      },
    },
    outputSchema: {
      type: 'array',
      items: { type: 'object' },
    },
    handlerRef: 'scanner.getNewPairs',
  },
  {
    id: 'scanner.create_filter_preview',
    name: 'scanner.create_filter_preview',
    description: 'Preview results of a custom scanner filter. Solana only.',
    riskClass: 'read',
    requiredPlan: 'starter',
    quotaCost: 5,
    timeoutMs: 10000,
    status: 'implemented',
    supportedChains: ['solana'],
    inputSchema: {
      type: 'object',
      required: ['filters'],
      properties: {
        filters: {
          type: 'object',
          properties: {
            minLiquidityUsd: { type: 'number' },
            maxAgeDays: { type: 'number' },
            minVolume24hUsd: { type: 'number' },
            limit: { type: 'number' },
          },
        },
      },
    },
    outputSchema: {
      type: 'array',
      items: { type: 'object' },
    },
    handlerRef: 'scanner.createFilterPreview',
  },

  // ── Swap tools ─────────────────────────────────────────────────────────────
  {
    id: 'swap.get_quote',
    name: 'swap.get_quote',
    description:
      'Get a Jupiter swap quote for a token pair on Solana. Returns quote data only — does NOT build a transaction.',
    riskClass: 'prepare',
    requiredPlan: 'pro',
    quotaCost: 5,
    timeoutMs: 15000,
    status: 'implemented',
    supportedChains: ['solana'],
    inputSchema: {
      type: 'object',
      required: ['inputMint', 'outputMint', 'inputAmountRaw', 'slippageBps'],
      properties: {
        inputMint: { type: 'string' },
        outputMint: { type: 'string' },
        inputAmountRaw: { type: 'string', description: 'Integer string of base units' },
        slippageBps: { type: 'number', minimum: 0, maximum: 5000 },
      },
    },
    outputSchema: {
      type: 'object',
      properties: {
        quote: { type: 'object' },
      },
    },
    handlerRef: 'swap.getQuote',
  },
  {
    id: 'swap.simulate',
    name: 'swap.simulate',
    description:
      'Simulate a swap transaction (dry-run). Returns estimated output and fee breakdown. Does NOT broadcast.',
    riskClass: 'simulate',
    requiredPlan: 'pro',
    quotaCost: 10,
    timeoutMs: 20000,
    status: 'partial',
    supportedChains: ['solana'],
    inputSchema: {
      type: 'object',
      required: ['txBase64'],
      properties: {
        txBase64: { type: 'string', description: 'Base64-encoded unsigned transaction' },
      },
    },
    outputSchema: {
      type: 'object',
      properties: {
        estimatedFee: { type: 'string' },
        actions: { type: 'array' },
        warnings: { type: 'array' },
        requiresUserSignature: { type: 'boolean' },
      },
    },
    handlerRef: 'swap.simulate',
  },
  {
    id: 'swap.prepare_transaction',
    name: 'swap.prepare_transaction',
    description:
      'Build an unsigned swap transaction for user review and signing. NEVER auto-signs or broadcasts.',
    riskClass: 'prepare',
    requiredPlan: 'pro',
    quotaCost: 15,
    timeoutMs: 20000,
    status: 'partial',
    supportedChains: ['solana'],
    inputSchema: {
      type: 'object',
      required: ['inputMint', 'outputMint', 'inputAmountRaw', 'slippageBps', 'walletAddress'],
      properties: {
        inputMint: { type: 'string' },
        outputMint: { type: 'string' },
        inputAmountRaw: { type: 'string' },
        slippageBps: { type: 'number', minimum: 0, maximum: 5000 },
        walletAddress: { type: 'string' },
      },
    },
    outputSchema: {
      type: 'object',
      properties: {
        quote: { type: 'object' },
        txBase64: { type: 'string' },
        requiresUserSignature: { type: 'boolean' },
        warning: { type: 'string' },
      },
    },
    handlerRef: 'swap.prepareTransaction',
  },

  // ── Subscription tools ─────────────────────────────────────────────────────
  {
    id: 'subscription.get_entitlement',
    name: 'subscription.get_entitlement',
    description:
      'Return the current plan and entitlement for the authenticated wallet. Source: in-memory mock (on-chain verification planned).',
    riskClass: 'read',
    requiredPlan: 'free',
    quotaCost: 1,
    timeoutMs: 5000,
    status: 'partial',
    supportedChains: ['*'],
    inputSchema: { type: 'object', properties: {} },
    outputSchema: {
      type: 'object',
      properties: {
        plan: { type: 'string' },
        source: { type: 'string' },
      },
    },
    handlerRef: 'subscription.getEntitlement',
  },
  {
    id: 'usage.get_quota',
    name: 'subscription.get_quota',
    description: 'Return MCP and AI quota usage for the authenticated wallet.',
    riskClass: 'read',
    requiredPlan: 'free',
    quotaCost: 1,
    timeoutMs: 5000,
    status: 'implemented',
    supportedChains: ['*'],
    inputSchema: { type: 'object', properties: {} },
    outputSchema: {
      type: 'object',
      properties: {
        plan: { type: 'string' },
        mcpCallsPerDay: { type: 'number' },
        used: { type: 'number' },
        remaining: { type: 'number' },
        resetAt: { type: 'number' },
      },
    },
    handlerRef: 'subscription.getQuota',
  },

  // ── Unsupported tools — no data source or chain adapter ready ─────────────
  {
    id: 'smart_money.get_signals',
    name: 'smart_money.get_signals',
    description: 'Get smart money wallet signals. Chain adapter not ready.',
    riskClass: 'read',
    requiredPlan: 'pro',
    quotaCost: 10,
    timeoutMs: 20000,
    status: 'unsupported',
    supportedChains: [],
    inputSchema: { type: 'object', properties: {} },
    outputSchema: { type: 'object' },
    handlerRef: 'smartMoney.getSignals',
  },
  {
    id: 'portfolio.get_public_snapshot',
    name: 'portfolio.get_public_snapshot',
    description: 'Get a public portfolio snapshot. Not yet implemented.',
    riskClass: 'read',
    requiredPlan: 'free',
    quotaCost: 3,
    timeoutMs: 10000,
    status: 'unsupported',
    supportedChains: [],
    inputSchema: { type: 'object', properties: {} },
    outputSchema: { type: 'object' },
    handlerRef: 'portfolio.getPublicSnapshot',
  },
  {
    id: 'bridge.get_quote',
    name: 'bridge.get_quote',
    description: 'Get a cross-chain bridge quote. EVM chain adapter not ready.',
    riskClass: 'prepare',
    requiredPlan: 'elite',
    quotaCost: 5,
    timeoutMs: 15000,
    status: 'unsupported',
    supportedChains: [],
    inputSchema: { type: 'object', properties: {} },
    outputSchema: { type: 'object' },
    handlerRef: 'bridge.getQuote',
  },
  {
    id: 'bridge.simulate',
    name: 'bridge.simulate',
    description: 'Simulate a cross-chain bridge transaction. EVM chain adapter not ready.',
    riskClass: 'simulate',
    requiredPlan: 'elite',
    quotaCost: 10,
    timeoutMs: 20000,
    status: 'unsupported',
    supportedChains: [],
    inputSchema: { type: 'object', properties: {} },
    outputSchema: { type: 'object' },
    handlerRef: 'bridge.simulate',
  },
  {
    id: 'alerts.validate_rule',
    name: 'alerts.validate_rule',
    description: 'Validate an alert rule definition. Alert engine not yet implemented.',
    riskClass: 'read',
    requiredPlan: 'starter',
    quotaCost: 2,
    timeoutMs: 5000,
    status: 'unsupported',
    supportedChains: [],
    inputSchema: { type: 'object', properties: {} },
    outputSchema: { type: 'object' },
    handlerRef: 'alerts.validateRule',
  },
];

// ---------------------------------------------------------------------------
// Helper functions
// ---------------------------------------------------------------------------

/** Look up a tool by its id. Returns undefined if not found. */
export function getTool(id: string): IntelligenceTool | undefined {
  return TOOL_REGISTRY.find((t) => t.id === id);
}

/** Return all tools with the given status. */
export function getToolsByStatus(status: ToolStatus): IntelligenceTool[] {
  return TOOL_REGISTRY.filter((t) => t.status === status);
}

/**
 * Return all tools that support the given chain.
 * Chain-agnostic tools (supportedChains includes '*') are always included.
 */
export function getToolsByChain(chain: string): IntelligenceTool[] {
  return TOOL_REGISTRY.filter(
    (t) => t.supportedChains.includes('*') || t.supportedChains.includes(chain),
  );
}

/** Return only tools with status 'implemented'. */
export function getImplementedTools(): IntelligenceTool[] {
  return TOOL_REGISTRY.filter((t) => t.status === 'implemented');
}
