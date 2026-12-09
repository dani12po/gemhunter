# ADR-010: Canonical Accounting Chain for Global Quota & Membership

| Field | Value |
|---|---|
| **Status** | **OPEN — requires owner decision** |
| **Date** | 2026-12-09 |
| **Deciders** | Product owner (pending) |

## Context

GEM HUNTER requires a single canonical ledger that is the global source of truth for:

1. **Quota consumption** — every AI, MCP, and Web request decrements from the same counter, shared across all wallets linked to the same identity, regardless of which Vercel pod handles the request.
2. **Membership state** — which plan tier is active for an identity, when it expires, and what payment confirmed it.

Currently, quota is tracked in separate in-memory Maps (one per AI subsystem, one per MCP subsystem), which are not shared across Vercel serverless instances. This means:

- A user on two simultaneous requests hitting different pods can exceed their quota.
- MCP and Web quota counters diverge.
- Counters reset unpredictably on pod restart.
- There is no global enforcement for paid plans.

ADR-006 documented the need for a canonical ledger but left the choice open. This ADR expands the comparison with the linked-identity and multi-chain context established in Phase 07.

## Options compared

### Option A: Solana on-chain ledger

A Solana program maintains a quota PDA per identity. Each `consumeQuota` call submits a transaction; the program atomically decrements the counter and records the `requestId` for replay protection.

| Factor | Assessment |
|---|---|
| Gas cost per quota call | ~$0.00025 (0.000005 SOL at ~$50/SOL) |
| Finality speed | 1–2 s (optimistic confirmation) |
| Team familiarity | High — existing Ed25519 auth and subscription verifier are Solana-native |
| Cross-chain proof complexity | Low — Solana already the primary chain; EVM payments need a bridge/oracle |
| Wallet friction | Requires a micro-transaction signature per quota consumption (unless prepaid) |
| Security audit availability | Anchor/native programs are well-audited by Ottersec, Halborn, etc. |
| Upgradeability | Anchor upgradeable programs via upgrade authority |
| Zero-cost-first compliance | Transaction fees add up; free-tier users pay micro-fees unless quota PDA is fee-sponsored |

### Option B: Ethereum L2 (Base or Arbitrum)

A Solidity contract on Base or Arbitrum manages the quota ledger.

| Factor | Assessment |
|---|---|
| Gas cost per quota call | $0.001–$0.01 on Base/Arbitrum (higher than Solana) |
| Finality speed | 1–3 s (Base) or 1–2 s (Arbitrum) |
| Team familiarity | Moderate — EVM is broader ecosystem but team is Solana-focused |
| Cross-chain proof complexity | High — Solana payments need a bridge to trigger EVM state changes |
| Wallet friction | MetaMask/WalletConnect standard; Solana wallets need extra step |
| Security audit availability | Extensive EVM audit firms; more template contracts available |
| Upgradeability | UUPS or transparent proxy patterns |
| Zero-cost-first compliance | Higher gas than Solana; free-tier sponsorship feasible via meta-tx |

### Option C: Dedicated registry chain (custom or app-chain)

A purpose-built chain or rollup with custom accounting logic.

| Factor | Assessment |
|---|---|
| Gas cost per quota call | Potentially near-zero (custom gas model) |
| Finality speed | Configurable |
| Team familiarity | Low — requires new tooling, validators, bridge infrastructure |
| Cross-chain proof complexity | Very high — messages from Solana and EVM both need bridges |
| Security audit availability | Low — custom chain is harder to audit |
| Upgradeability | Fully flexible |
| Zero-cost-first compliance | Infrastructure cost likely high |

### Option D: Hybrid (in-memory / off-chain for free tier, on-chain for paid)

Keep in-memory Maps for free-tier quota (best-effort, known inconsistency). Use on-chain ledger only for INTRO/PRO/PREMIUM tiers.

| Factor | Assessment |
|---|---|
| Implementation effort | Low for free tier; full chain complexity only for paid |
| Risk | Free-tier abuse (pod proliferation); paid tier correct |
| Consistency | Free: inconsistent. Paid: canonical. |
| Zero-cost-first compliance | Yes — no tx fees for free users |

## Comparison summary

| Factor | Solana (A) | EVM L2 (B) | Custom chain (C) | Hybrid (D) |
|---|---|---|---|---|
| Gas per call | ~$0.00025 | $0.001–0.01 | Near-zero | Zero (free), A/B for paid |
| Finality | 1–2 s | 1–3 s | Custom | Same |
| Team fit | ★★★★★ | ★★★ | ★ | ★★★★★ |
| Cross-chain complexity | Low | High | Very high | Low |
| Audit availability | High | Very high | Low | High |
| Upgradeability | Moderate | High | Full | Moderate |

## Recommendation

**DEFERRED.** The owner must select an option before Phase 07 implementation can proceed beyond interface/test work.

Preliminary recommendation from engineering: **Option A (Solana)** is the best fit given existing team expertise and the Ed25519 auth infrastructure already in place. However, a hybrid approach (Option D) may be appropriate to reduce friction for free-tier users.

**Option D could combine:**
- In-memory ledger for free-tier (best-effort, documented inconsistency).
- Solana on-chain ledger for INTRO/PRO/PREMIUM (strict enforcement).

The in-memory ledger implemented in Phase 07 (`src/lib/quota/inMemoryLedger.ts`) is explicitly temporary and must be replaced after this decision.

## Open questions for owner

1. Is strict quota enforcement required for free-tier at launch, or is best-effort acceptable?
2. If Solana: will the platform sponsor transaction fees for quota calls, or will users pay?
3. If hybrid: is it acceptable that free-tier users can exceed quota by a factor of Vercel pod count?
4. Which chain will also serve as the canonical membership/subscription ledger? (Must align with payment adapter choice.)
5. What is the acceptable latency budget for a `consumeQuota` call in the hot path?

## Consequences (deferred until decision)

The chosen option will determine:
- Whether `src/lib/quota/inMemoryLedger.ts` is replaced with a Solana program client or EVM contract client.
- Whether `src/lib/subscription/verifier.ts` is extended or replaced.
- The design of the multi-chain payment adapter.
- Whether Vercel edge functions can serve the quota check or if a backend worker is needed.

**This ADR must remain OPEN until the owner explicitly selects an option and approves contract deployment.**
Engineering must not deploy a quota ledger contract without this decision and an independent security audit.
