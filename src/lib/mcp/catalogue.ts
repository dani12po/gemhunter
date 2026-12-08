// MCP tool catalogue — all 20 tool definitions with JSON Schema.
// getCatalogueEntry: look up a tool by name.
// isPlanSufficient: ordinal plan check (free < starter < pro < elite).

import type { McpTool, McpToolDefinition } from './types';
import type { AiPlan } from '../ai/types';

const PLAN_ORDER: AiPlan[] = ['free', 'starter', 'pro', 'elite'];

export function isPlanSufficient(userPlan: AiPlan, requiredPlan: AiPlan): boolean {
  return PLAN_ORDER.indexOf(userPlan) >= PLAN_ORDER.indexOf(requiredPlan);
}

export const MCP_CATALOGUE: McpToolDefinition[] = [
  {
    name: 'chains.list_supported',
    description: 'Returns all chains supported by GEM HUNTER with their capabilities and status.',
    riskClass: 'read',
    minPlan: 'free',
    quotaCost: 1,
    timeoutMs: 5000,
    sideEffects: false,
    supported: true,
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
  },
  {
    name: 'tokens.search',
    description: 'Search for tokens by query string on a given chain.',
    riskClass: 'read',
    minPlan: 'free',
    quotaCost: 2,
    timeoutMs: 10000,
    sideEffects: false,
    supported: true,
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
  },
  {
    name: 'tokens.get_details',
    description: 'Get metadata and market data for a specific token by its mint address.',
    riskClass: 'read',
    minPlan: 'free',
    quotaCost: 2,
    timeoutMs: 10000,
    sideEffects: false,
    supported: true,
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
  },
  {
    name: 'tokens.get_risk_report',
    description:
      'Get an on-chain risk report for a token (mint authority, freeze authority, holder concentration).',
    riskClass: 'read',
    minPlan: 'free',
    quotaCost: 5,
    timeoutMs: 15000,
    sideEffects: false,
    supported: true,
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
  },
  {
    name: 'tokens.compare',
    description: 'Compare up to 5 tokens side-by-side (metadata + market data).',
    riskClass: 'read',
    minPlan: 'starter',
    quotaCost: 10,
    timeoutMs: 20000,
    sideEffects: false,
    supported: true,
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
  },
  {
    name: 'wallet.get_public_balances',
    description: 'Get SOL and SPL token balances for a wallet address (public data only).',
    riskClass: 'read',
    minPlan: 'starter',
    quotaCost: 3,
    timeoutMs: 10000,
    sideEffects: false,
    supported: true,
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
  },
  {
    name: 'wallet.get_public_activity',
    description: 'Get recent public transaction activity for a wallet (limited history).',
    riskClass: 'read',
    minPlan: 'starter',
    quotaCost: 5,
    timeoutMs: 15000,
    sideEffects: false,
    supported: true,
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
  },
  {
    name: 'scanner.get_new_pairs',
    description: 'Discover newly listed token pairs on Solana DEXes.',
    riskClass: 'read',
    minPlan: 'free',
    quotaCost: 3,
    timeoutMs: 15000,
    sideEffects: false,
    supported: true,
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
  },
  {
    name: 'scanner.create_filter_preview',
    description: 'Preview results of a custom scanner filter without saving the rule.',
    riskClass: 'read',
    minPlan: 'starter',
    quotaCost: 5,
    timeoutMs: 10000,
    sideEffects: false,
    supported: true,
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
  },
  {
    name: 'swap.get_quote',
    description:
      'Get a Jupiter swap quote for a token pair. Returns quote data only — does NOT build a transaction.',
    riskClass: 'prepare',
    minPlan: 'pro',
    quotaCost: 5,
    timeoutMs: 15000,
    sideEffects: false,
    supported: true,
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
  },
  {
    name: 'swap.simulate',
    description:
      'Simulate a swap transaction (dry-run). Returns estimated output and fee breakdown. Does NOT broadcast.',
    riskClass: 'simulate',
    minPlan: 'pro',
    quotaCost: 10,
    timeoutMs: 20000,
    sideEffects: false,
    supported: true,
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
  },
  {
    name: 'swap.prepare_transaction',
    description:
      'Build an unsigned swap transaction for user review and signing. NEVER auto-signs or broadcasts.',
    riskClass: 'prepare',
    minPlan: 'pro',
    quotaCost: 15,
    timeoutMs: 20000,
    sideEffects: false,
    supported: true,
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
  },
  {
    name: 'subscription.get_entitlement',
    description: 'Return the current plan and entitlement for the authenticated wallet.',
    riskClass: 'read',
    minPlan: 'free',
    quotaCost: 1,
    timeoutMs: 5000,
    sideEffects: false,
    supported: true,
    inputSchema: {
      type: 'object',
      properties: {},
    },
    outputSchema: {
      type: 'object',
      properties: {
        plan: { type: 'string' },
        source: { type: 'string' },
      },
    },
  },
  {
    name: 'subscription.get_quota',
    description: 'Return MCP and AI quota usage for the authenticated wallet.',
    riskClass: 'read',
    minPlan: 'free',
    quotaCost: 1,
    timeoutMs: 5000,
    sideEffects: false,
    supported: true,
    inputSchema: {
      type: 'object',
      properties: {},
    },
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
  },
  {
    name: 'market.get_overview',
    description: 'Get a market overview (not yet implemented).',
    riskClass: 'read',
    minPlan: 'starter',
    quotaCost: 2,
    timeoutMs: 10000,
    sideEffects: false,
    supported: false,
    inputSchema: { type: 'object', properties: {} },
    outputSchema: { type: 'object' },
  },
  {
    name: 'smart_money.get_signals',
    description: 'Get smart money wallet signals (not yet implemented).',
    riskClass: 'read',
    minPlan: 'pro',
    quotaCost: 10,
    timeoutMs: 20000,
    sideEffects: false,
    supported: false,
    inputSchema: { type: 'object', properties: {} },
    outputSchema: { type: 'object' },
  },
  {
    name: 'portfolio.get_public_snapshot',
    description: 'Get a public portfolio snapshot (not yet implemented).',
    riskClass: 'read',
    minPlan: 'free',
    quotaCost: 3,
    timeoutMs: 10000,
    sideEffects: false,
    supported: false,
    inputSchema: { type: 'object', properties: {} },
    outputSchema: { type: 'object' },
  },
  {
    name: 'bridge.get_quote',
    description: 'Get a cross-chain bridge quote (not yet implemented).',
    riskClass: 'prepare',
    minPlan: 'elite',
    quotaCost: 5,
    timeoutMs: 15000,
    sideEffects: false,
    supported: false,
    inputSchema: { type: 'object', properties: {} },
    outputSchema: { type: 'object' },
  },
  {
    name: 'bridge.simulate',
    description: 'Simulate a cross-chain bridge transaction (not yet implemented).',
    riskClass: 'simulate',
    minPlan: 'elite',
    quotaCost: 10,
    timeoutMs: 20000,
    sideEffects: false,
    supported: false,
    inputSchema: { type: 'object', properties: {} },
    outputSchema: { type: 'object' },
  },
  {
    name: 'alerts.validate_rule',
    description: 'Validate an alert rule definition (not yet implemented).',
    riskClass: 'read',
    minPlan: 'starter',
    quotaCost: 2,
    timeoutMs: 5000,
    sideEffects: false,
    supported: false,
    inputSchema: { type: 'object', properties: {} },
    outputSchema: { type: 'object' },
  },
];

export function getCatalogueEntry(name: McpTool): McpToolDefinition | undefined {
  return MCP_CATALOGUE.find((t) => t.name === name);
}
