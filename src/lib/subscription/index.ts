/**
 * Subscription module barrel export.
 * Server-only exports (verifier) are safe to import from API routes and tests.
 * Client components should import only from './types'.
 */

export {
  SubscriptionVerifier,
  subscriptionVerifier,
  SubscriptionVerifierError,
  verifyEntitlement,
  createEntitlementProof,
  verifyProof,
} from './verifier';

export type { EntitlementResult } from './verifier';

export type { PlanDefinition } from './types';
