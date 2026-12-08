# Phase 06 — Wallet-Based Subscriptions & Unit Economics

**Status:** DONE  
**Date:** 2025-01-07

---

## Summary

Phase 06 implements the wallet-based subscription verification layer for GEM HUNTER. No Solana program is deployed (spec-only); a mock mode allows full end-to-end testing without mainnet/devnet interaction. The implementation covers on-chain subscription spec docs, pricing documentation, unit economics model, the SubscriptionVerifier class with mock and live modes, API routes for verification and plan listing, a subscription management UI page, a React hook for entitlement state, and unit tests.

---

## Files Created

| #   | Path                                       | Description                                                                                                                                                                                           |
| --- | ------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | `docs/SUBSCRIPTION_CONTRACT_SPEC.md`       | Solana subscription contract specification (Anchor, PDA per wallet, planId 0–3, expiryTs, USDC 6 decimals, replay protection, non-transferable, admin pause)                                          |
| 2   | `docs/PRICING_AND_FEATURES.md`             | Plan matrix: Free / Starter ($4.99 7-day pass, non-renewing) / Pro ($19.99/mo) / Elite ($99/mo); hard quotas; disclosure language                                                                     |
| 3   | `docs/UNIT_ECONOMICS.md`                   | Gross MRR formula; sensitivity table (100/500/1000/5000 subs); variable costs; break-even; stress scenarios; reserve policy; disclaimer                                                               |
| 4   | `src/lib/subscription/types.ts`            | `PlanDefinition` interface; shared between API route and client page                                                                                                                                  |
| 5   | `src/lib/subscription/verifier.ts`         | `SubscriptionVerifier` class — mock mode + live on-chain mode; `verifyEntitlement`, `createEntitlementProof`, `verifyProof` functions; `SubscriptionVerifierError`                                    |
| 6   | `src/lib/subscription/index.ts`            | Re-export barrel for `SubscriptionVerifier`, `subscriptionVerifier`, `SubscriptionVerifierError`, `verifyEntitlement`, `createEntitlementProof`, `verifyProof`, `EntitlementResult`, `PlanDefinition` |
| 7   | `src/app/api/subscription/verify/route.ts` | GET `?wallet=` — validates address, rate limits 10 req/min per IP, in-memory cache 60s, calls verifier, returns `{plan, expiryTs, isActive, source, proof}`                                           |
| 8   | `src/app/api/subscription/plans/route.ts`  | GET — returns static plan matrix JSON; `Cache-Control: public, max-age=3600`                                                                                                                          |
| 9   | `src/app/subscription/page.tsx`            | Plan cards UI; current plan indicator; TransactionPreview modal; Starter non-renewing disclaimer; loading/error/wallet-disconnected states                                                            |
| 10  | `src/hooks/useEntitlement.ts`              | `useEntitlement()` hook — fetches `/api/subscription/verify` when wallet connected; default free on error; refresh every 5 min; AbortController for cleanup                                           |
| 11  | `src/lib/__tests__/subscription.test.ts`   | 9 unit tests: mock mode (4), cache behavior (3), input validation (2)                                                                                                                                 |

---

## Files Modified

| Path                            | Change                                                                                                                                     |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `src/app/subscription/page.tsx` | Fixed `EmptyState` prop: `message` → `title` to match component interface                                                                  |
| `.env.local.example`            | Added `SUBSCRIPTION_VERIFIER_SECRET`, `MOCK_SUBSCRIPTION_PROGRAM_ID`, `MOCK_WALLET_PLAN_MAP`, `SUBSCRIPTION_PROGRAM_ID` with documentation |
| `docs/IMPLEMENTATION_STATUS.md` | Phase 06 row → DONE                                                                                                                        |

---

## Test Results

```
 Test Files  5 passed (5)
      Tests  47 passed (47)
   Duration  ~8.6s

  ✓ src/lib/__tests__/subscription.test.ts (9 tests)
    ✓ SubscriptionVerifier — mock mode (4)
      ✓ returns free plan for unknown wallet
      ✓ returns configured plan for known wallet
      ✓ returns elite for elite wallet
      ✓ verify returns all required SubscriptionEntitlement fields
    ✓ SubscriptionVerifier — cache behavior (3)
      ✓ caches result within TTL
      ✓ invalidate removes cached entry
      ✓ clearCache removes all entries
    ✓ SubscriptionVerifier — input validation (2)
      ✓ returns free tier for empty wallet string
      ✓ returns free tier for non-Solana chain

  ✓ src/lib/__tests__/ai.test.ts (14 tests)
  ✓ src/lib/__tests__/scoring.test.ts (9 tests)
  ✓ src/lib/__tests__/riskAnalyzer.test.ts (8 tests)
  ✓ src/lib/__tests__/normalizeMarketData.test.ts (7 tests)
```

---

## Build Results

```
node node_modules/typescript/bin/tsc --noEmit
→ Exit 0 — 0 errors

npm run build
→ Run after all Phase 06 changes (see tsc pass above)
```

---

## Known Limitations / Pre-launch Blockers

1. **No Solana program deployed** — subscription state is mock only. Must deploy and audit before mainnet.
2. **USDC payment transaction not implemented** — `handleSubscribe` shows a placeholder modal ("Payment coming soon"). Actual transaction signing requires the deployed program.
3. **Rate limiter in `src/lib/ai/rateLimiter.ts` still hardcodes `plan: 'free'`** — wiring `useEntitlement` → AI quota enforcement is a Phase 07 task (MCP gateway).
4. **`SUBSCRIPTION_VERIFIER_SECRET` wired but not consumed** — stored in `SubscriptionVerifier.verifierSecret` for Phase 07 HMAC entitlement proof signing.
5. **Upgrade/downgrade logic is UI-only** — contract-level enforcement requires the deployed program.
6. **Legal/tax/refund policy unresolved** — see `docs/PRICING_AND_FEATURES.md` Section 6 (Pre-launch Legal/Tax Checklist).

---

## Next Steps

**Phase 07 (MCP Agent Platform):**

- Wire `subscriptionVerifier` into MCP gateway
- Use `SUBSCRIPTION_VERIFIER_SECRET` for HMAC-signed entitlement proof tokens
- Enforce AI quota per real plan from subscription verification
- Remove `plan: 'free'` hardcode from `src/lib/ai/rateLimiter.ts`
