/**
 * src/lib/chain/capabilityGate.ts
 *
 * Capability gate helpers for UI, API, and MCP layers.
 * Uses the per-capability status matrix from the chain registry (Phase 04).
 *
 * A capability is considered "available" when its status is 'active' or 'partial'.
 * 'planned' and 'disabled' are treated as unavailable.
 */

import { getCapabilityStatus } from './registry';
import type { ChainCapabilityMatrix } from './types';
import type { ChainId } from './types';

// ---------------------------------------------------------------------------
// isCapabilityAvailable
// ---------------------------------------------------------------------------

/**
 * Returns true when the capability status for the given chain is 'active' or 'partial'.
 * Returns false for 'planned' or 'disabled'.
 *
 * @param chainId - Canonical chain ID (e.g. 'solana:mainnet-beta', 'evm:1')
 * @param capability - The capability to check
 */
export function isCapabilityAvailable(
  chainId: ChainId,
  capability: keyof ChainCapabilityMatrix,
): boolean {
  const status = getCapabilityStatus(chainId, capability);
  return status === 'active' || status === 'partial';
}

// ---------------------------------------------------------------------------
// assertCapabilityAvailable
// ---------------------------------------------------------------------------

/**
 * Throws a CapabilityUnavailableError if the capability is not available ('active'|'partial')
 * for the given chain. Returns void if available.
 *
 * @param chainId - Canonical chain ID
 * @param capability - The capability to check
 * @throws CapabilityUnavailableError
 */
export function assertCapabilityAvailable(
  chainId: ChainId,
  capability: keyof ChainCapabilityMatrix,
): void {
  if (!isCapabilityAvailable(chainId, capability)) {
    const status = getCapabilityStatus(chainId, capability);
    throw new CapabilityUnavailableError(chainId, capability, status);
  }
}

// ---------------------------------------------------------------------------
// CapabilityUnavailableError
// ---------------------------------------------------------------------------

export class CapabilityUnavailableError extends Error {
  readonly chainId: ChainId;
  readonly capability: keyof ChainCapabilityMatrix;
  readonly capabilityStatus: string;

  constructor(
    chainId: ChainId,
    capability: keyof ChainCapabilityMatrix,
    capabilityStatus: string,
  ) {
    super(
      `Capability "${capability}" is not available for chain "${chainId}" (status: ${capabilityStatus})`,
    );
    this.name = 'CapabilityUnavailableError';
    this.chainId = chainId;
    this.capability = capability;
    this.capabilityStatus = capabilityStatus;
  }
}
