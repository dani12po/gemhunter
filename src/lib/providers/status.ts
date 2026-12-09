/**
 * Provider status summary — ephemeral, best-effort health view.
 *
 * Returns the current circuit breaker state for all registered providers.
 * This is in-memory only; it resets on server restart and does not use a DB.
 *
 * Used by GET /api/health to expose provider health to developers/admins.
 * API keys and internal URLs must NOT be included in the output.
 */

import type { ProviderHealthStatus } from './types';
import { listProviders, estimatedCostClass } from './registry';
import { getCircuitState } from './manager';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function deriveStatus(
  failures: number,
  openUntil: number,
): ProviderHealthStatus['status'] {
  const now = Date.now();
  if (openUntil > now) return 'down';
  if (failures > 0) return 'degraded';
  return 'unknown'; // no information yet — not necessarily healthy
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Returns a ProviderHealthStatus for every provider in the registry.
 * Status is derived from the in-memory circuit breaker state.
 * Providers that have never been called show 'unknown' status.
 */
export function getProviderStatusSummary(): ProviderHealthStatus[] {
  return listProviders().map((config) => {
    const circuit = getCircuitState(config.id);

    const status = deriveStatus(circuit.failures, circuit.openUntil);

    return {
      providerId: config.id,
      status,
      lastCheckedAt: circuit.lastSuccessAt ?? 0,
      lastSuccessAt: circuit.lastSuccessAt,
      errorMessage: circuit.lastErrorMessage,
      estimatedCostClass: estimatedCostClass(config.pricingClass),
    };
  });
}
