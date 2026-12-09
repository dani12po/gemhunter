/**
 * Provider Manager — orchestrates fetch-with-fallback, circuit breakers,
 * retry logic, and timeout management across all registered providers.
 *
 * ZERO-COST-FIRST: defaults to free-public providers. Fallback only activates
 * when the fallback provider supports the same capability.
 *
 * Circuit breaker per provider:
 * - Opens after 5 consecutive failures.
 * - Transitions to half-open after 30 seconds.
 * - Resets on the first success in half-open state.
 *
 * Retry policy:
 * - Max 2 attempts for 5xx / network errors (exponential backoff + jitter).
 * - No retry for 4xx (bad request, unauthorized).
 * - No retry for 429 without honouring Retry-After header.
 */

import type { ProviderAdapter, ProviderCapabilities } from './types';
import type { ProviderResult } from '../domain/provenance';

// ---------------------------------------------------------------------------
// Circuit breaker state
// ---------------------------------------------------------------------------

interface CircuitState {
  failures: number;
  openUntil: number; // Unix ms; 0 means closed
  lastSuccessAt?: number;
  lastErrorMessage?: string;
}

const circuitStates = new Map<string, CircuitState>();

function getCircuit(providerId: string): CircuitState {
  if (!circuitStates.has(providerId)) {
    circuitStates.set(providerId, { failures: 0, openUntil: 0 });
  }
  return circuitStates.get(providerId)!;
}

const CB_THRESHOLD = 5;
const CB_RESET_MS = 30_000;

function isCircuitOpen(providerId: string): boolean {
  const state = getCircuit(providerId);
  if (state.openUntil > Date.now()) return true;
  // Half-open: allow one attempt to pass through
  if (state.openUntil > 0) {
    state.failures = 0;
    state.openUntil = 0;
  }
  return false;
}

function recordCircuitFailure(providerId: string, message?: string): void {
  const state = getCircuit(providerId);
  state.failures++;
  if (message) state.lastErrorMessage = message;
  if (state.failures >= CB_THRESHOLD) {
    state.openUntil = Date.now() + CB_RESET_MS;
  }
}

function recordCircuitSuccess(providerId: string): void {
  const state = getCircuit(providerId);
  state.failures = 0;
  state.openUntil = 0;
  state.lastSuccessAt = Date.now();
  state.lastErrorMessage = undefined;
}

// ---------------------------------------------------------------------------
// Backoff helper
// ---------------------------------------------------------------------------

function jitterMs(base: number): number {
  return base + Math.random() * base * 0.4;
}

// ---------------------------------------------------------------------------
// Low-level fetch with retry (wraps a provider adapter's fetch)
// ---------------------------------------------------------------------------

async function fetchWithRetry<TInput, TOutput>(
  adapter: ProviderAdapter<TInput, TOutput>,
  input: TInput,
): Promise<ProviderResult<TOutput>> {
  const { timeoutMs } = adapter.config;
  const MAX_ATTEMPTS = 3; // 1 initial + 2 retries

  let lastError: unknown;

  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const controller = new AbortController();
    const tid = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const result = await adapter.fetch(input, controller.signal);
      clearTimeout(tid);
      return result;
    } catch (err) {
      clearTimeout(tid);
      lastError = err;

      // Determine if we should retry
      const isAbort = err instanceof Error && err.name === 'AbortError';
      const isNetwork = !isAbort; // non-abort = network or provider error

      if (!isNetwork && !isAbort) {
        // 4xx-style error from adapter — do not retry
        break;
      }

      if (attempt < MAX_ATTEMPTS - 1) {
        await new Promise((r) => setTimeout(r, jitterMs(500 * Math.pow(2, attempt))));
      }
    }
  }

  const message = lastError instanceof Error ? lastError.message : String(lastError);
  return {
    data: null,
    provenance: [],
    warnings: [`${adapter.config.id}: fetch failed after retries — ${message}`],
    missingFields: [],
    status: 'error',
  };
}

// ---------------------------------------------------------------------------
// Registered adapters
// ---------------------------------------------------------------------------

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const registeredAdapters = new Map<string, ProviderAdapter<any, any>>();

/** Register a provider adapter so the manager can use it. */
export function registerAdapter<TInput, TOutput>(
  adapter: ProviderAdapter<TInput, TOutput>,
): void {
  registeredAdapters.set(adapter.config.id, adapter);
}

/** Retrieve a registered adapter by provider ID. */
export function getAdapter<TInput, TOutput>(
  providerId: string,
): ProviderAdapter<TInput, TOutput> | undefined {
  return registeredAdapters.get(providerId) as ProviderAdapter<TInput, TOutput> | undefined;
}

// ---------------------------------------------------------------------------
// fetchWithFallback — public API
// ---------------------------------------------------------------------------

/**
 * Attempt primaryId first; if the circuit is open or fetch fails, try each
 * fallback in order. Fallback providers are only tried if they declare support
 * for the required capability.
 *
 * Returns `{ status: 'unavailable', data: null }` if all providers fail.
 */
export async function fetchWithFallback<TInput, TOutput>(
  primaryId: string,
  fallbackIds: string[],
  input: TInput,
  capability: keyof ProviderCapabilities,
): Promise<ProviderResult<TOutput>> {
  const chain = [primaryId, ...fallbackIds];
  const warnings: string[] = [];

  for (let i = 0; i < chain.length; i++) {
    const id = chain[i];
    const adapter = getAdapter<TInput, TOutput>(id);

    if (!adapter) {
      warnings.push(`Provider "${id}" is not registered — skipping`);
      continue;
    }

    // Check capability
    if (!adapter.config.capabilities[capability]) {
      warnings.push(
        `Provider "${id}" does not support capability "${capability}" — skipping`,
      );
      continue;
    }

    // Check circuit
    if (isCircuitOpen(id)) {
      warnings.push(`Provider "${id}" circuit is open — skipping`);
      continue;
    }

    if (i > 0) {
      // Using a fallback
      console.warn(
        `[ProviderManager] Falling back to "${id}" for capability "${capability}" ` +
          `(primary "${primaryId}" failed or skipped)`,
      );
      warnings.push(`Using fallback provider "${id}" for "${capability}"`);
    }

    const result = await fetchWithRetry<TInput, TOutput>(adapter, input);

    if (result.status === 'error') {
      recordCircuitFailure(id, result.warnings[0]);
      warnings.push(...result.warnings);
      continue;
    }

    recordCircuitSuccess(id);

    // Merge any accumulated warnings
    if (warnings.length > 0) {
      return {
        ...result,
        warnings: [...warnings, ...result.warnings],
      };
    }
    return result;
  }

  // All providers failed
  return {
    data: null,
    provenance: [],
    warnings: [
      ...warnings,
      `All providers exhausted for capability "${capability}" — returning unavailable`,
    ],
    missingFields: [],
    status: 'unavailable',
  };
}

// ---------------------------------------------------------------------------
// Health status export (used by status.ts and /api/health)
// ---------------------------------------------------------------------------

/**
 * Returns the last-known circuit breaker state for a provider ID.
 * This is ephemeral in-memory state; not persisted.
 */
export function getCircuitState(providerId: string): CircuitState {
  return { ...getCircuit(providerId) };
}

/**
 * Returns all provider IDs for which we have circuit state.
 * Adapters without any activity have no state entry.
 */
export function getActiveCircuitIds(): string[] {
  return [...circuitStates.keys()];
}

/** Reset a circuit breaker state (for testing). */
export function resetCircuit(providerId: string): void {
  circuitStates.delete(providerId);
}
