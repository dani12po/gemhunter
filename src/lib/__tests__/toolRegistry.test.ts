/**
 * Tool Registry tests (Phase 06).
 */

import { describe, it, expect } from 'vitest';
import {
  TOOL_REGISTRY,
  getTool,
  getToolsByStatus,
  getToolsByChain,
  getImplementedTools,
} from '../intelligence/toolRegistry';

describe('TOOL_REGISTRY', () => {
  it('is a non-empty array', () => {
    expect(Array.isArray(TOOL_REGISTRY)).toBe(true);
    expect(TOOL_REGISTRY.length).toBeGreaterThan(0);
  });

  it('every tool has required fields', () => {
    for (const tool of TOOL_REGISTRY) {
      expect(typeof tool.id).toBe('string');
      expect(typeof tool.name).toBe('string');
      expect(typeof tool.description).toBe('string');
      expect(['read', 'prepare', 'simulate']).toContain(tool.riskClass);
      expect(['free', 'starter', 'pro', 'elite']).toContain(tool.requiredPlan);
      expect(typeof tool.quotaCost).toBe('number');
      expect(typeof tool.timeoutMs).toBe('number');
      expect(['implemented', 'partial', 'unsupported', 'deprecated']).toContain(tool.status);
      expect(Array.isArray(tool.supportedChains)).toBe(true);
      expect(typeof tool.handlerRef).toBe('string');
    }
  });
});

describe('getImplementedTools()', () => {
  it('returns only tools with status="implemented"', () => {
    const implemented = getImplementedTools();
    expect(implemented.length).toBeGreaterThan(0);
    for (const t of implemented) {
      expect(t.status).toBe('implemented');
    }
  });

  it('does not include partial or unsupported tools', () => {
    const implemented = getImplementedTools();
    for (const t of implemented) {
      expect(t.status).not.toBe('partial');
      expect(t.status).not.toBe('unsupported');
    }
  });

  it('includes chains.list_supported, scanner.get_new_pairs, swap.get_quote', () => {
    const ids = getImplementedTools().map((t) => t.id);
    expect(ids).toContain('chains.list_supported');
    expect(ids).toContain('scanner.get_new_pairs');
    expect(ids).toContain('swap.get_quote');
  });
});

describe('getTool()', () => {
  it('returns the tool for a known id', () => {
    const tool = getTool('tokens.get_details');
    expect(tool).toBeDefined();
    expect(tool?.id).toBe('tokens.get_details');
  });

  it('returns undefined for an unknown id', () => {
    expect(getTool('nonexistent')).toBeUndefined();
  });

  it('returns undefined for empty string', () => {
    expect(getTool('')).toBeUndefined();
  });
});

describe('getToolsByStatus()', () => {
  it('returns only unsupported tools when status="unsupported"', () => {
    const tools = getToolsByStatus('unsupported');
    expect(tools.length).toBeGreaterThan(0);
    for (const t of tools) {
      expect(t.status).toBe('unsupported');
    }
  });

  it('bridge tools are unsupported', () => {
    const unsupported = getToolsByStatus('unsupported').map((t) => t.id);
    expect(unsupported).toContain('bridge.get_quote');
    expect(unsupported).toContain('bridge.simulate');
  });
});

describe('getToolsByChain()', () => {
  it('returns Solana-specific tools when querying "solana"', () => {
    const tools = getToolsByChain('solana');
    const ids = tools.map((t) => t.id);
    expect(ids).toContain('tokens.get_details');
    expect(ids).toContain('scanner.get_new_pairs');
    expect(ids).toContain('swap.get_quote');
  });

  it('includes chain-agnostic tools (*) in Solana results', () => {
    const tools = getToolsByChain('solana');
    const ids = tools.map((t) => t.id);
    // chains.list_supported is chain-agnostic
    expect(ids).toContain('chains.list_supported');
  });

  it('returns chain-agnostic tools when querying "evm"', () => {
    const tools = getToolsByChain('evm');
    const ids = tools.map((t) => t.id);
    // chain-agnostic tools should appear
    expect(ids).toContain('chains.list_supported');
  });

  it('does NOT return Solana-only tools when querying "evm"', () => {
    const tools = getToolsByChain('evm');
    const ids = tools.map((t) => t.id);
    // tokens.get_details is Solana-only, not in evm results
    expect(ids).not.toContain('tokens.get_details');
  });

  it('returns empty array for a chain with no specific tools and no wildcard tools', () => {
    // 'ton' has no tools registered
    const tools = getToolsByChain('ton');
    // chain-agnostic tools are still included
    const wildcardTools = TOOL_REGISTRY.filter((t) => t.supportedChains.includes('*'));
    expect(tools.length).toBe(wildcardTools.length);
  });
});
