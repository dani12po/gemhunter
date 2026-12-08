# ADR-007: Security Boundaries

**Status:** Accepted  
**Date:** 2025-01-01  
**Deciders:** GEM HUNTER architecture team

---

## Context

Phase 01 audit identified 20 security findings (SEC-01 through SEC-20), including two fund-loss critical issues. This ADR documents the security boundary decisions that govern the platform and tracks which issues have been addressed.

---

## Core security invariants

These invariants must never be violated, regardless of feature requirements:

1. **No private key storage.** Private keys and seed phrases must never be stored anywhere — not in `localStorage`, cookies, server memory, logs, or databases. All transaction signing happens in the user's wallet (browser extension or mobile app).

2. **No server-side signing.** The server never holds a wallet that processes user funds. The only server-side wallet that may exist is the platform fee recipient (read-only address used only as a destination).

3. **On-chain verification for entitlements.** Any access control decision based on subscription status must call `SubscriptionVerifier.verify()`. Client-side state (localStorage, component state) is advisory only.

4. **Network default is devnet.** `NEXT_PUBLIC_NETWORK` defaults to `devnet` when unset or invalid. Mainnet requires explicit, validated opt-in. This prevents accidental mainnet transactions in development or misconfigured deployments.

---

## Findings and their status (updated Phase 08)

Phase 08 retested all Phase 01 findings and remediated the remaining High items. Full registry: `docs/SECURITY_FINDINGS.md`.

- **SEC-01, SEC-02 (CRITICAL)** — Fixed in Phase 02. Retest PASS.
- **SEC-03, SEC-04 (HIGH)** — Fixed in Phase 02. Retest PASS (UPL-01/02/03).
- **SEC-05 (HIGH)** — FIXED in Phase 08: Jupiter key is server-only `JUPITER_API_KEY`, called via `/api/jupiter/quote` and `/api/jupiter/swap` proxies.
- **SEC-06 (HIGH)** — 127→11 vulnerabilities in Phase 08 (`@solana/wallet-adapter-wallets` pruned, `@pinata/sdk` removed, overrides added). Residual majors tracked as SEC-23/24/26.
- **SEC-07 (HIGH)** — FIXED in Phase 08: `SolanaProvider` migrated to `src/lib/network/defaults.ts` (devnet default).
- **SEC-10, SEC-15 (MEDIUM)** — FIXED in Phase 08 (real `escHtml`; CSP/HSTS in `vercel.json`).
- **SEC-08, SEC-11, SEC-12 (partial), SEC-13, SEC-14, SEC-16, SEC-17..20** — open hardening items for Phase 09.
- **SEC-21..SEC-27** — new Phase 08 findings (see registry). Release blockers: SEC-23 (next), SEC-24 (bigint-buffer), SEC-26 (raydium alpha), plus the Phase 06 mock-only billing program.

Historical detail of the Phase 02 fixes is preserved in git history; the authoritative per-finding record is `docs/SECURITY_FINDINGS.md`.

---

## Open tasks (future phases)

| Task                                                        | Phase | Description                                          |
| ----------------------------------------------------------- | ----- | ---------------------------------------------------- |
| Next.js major upgrade (React 19)                            | 09    | Clears SEC-23 (critical CVE range <=15.5.28)         |
| spl-token / web3.js major upgrades                          | 09    | Clears SEC-24 and the @solana/web3.js moderate chain |
| raydium-sdk-v2 stable release adoption                      | 09    | Clears SEC-26                                        |
| Nonce-based CSP (drop unsafe-inline/eval)                   | 09/10 | Hardening, not a blocker                             |
| CSV export escaping, Solscan cluster param, console cleanup | 09    | SEC-11, SEC-14, SEC-19                               |

---

## Related ADRs

- ADR-001: no database (reduces attack surface)
- ADR-005: subscription contract (on-chain verification)
- ADR-006: MCP auth (HMAC-proof-based access control)
