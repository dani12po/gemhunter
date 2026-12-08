# Security Findings — Accepted Risk Register

> Updated: Prompt 02 (Foundation/Tooling phase)
> Branch: upgrade/pro-redesign

## Methodology

npm audit run before and after Next.js upgrade (see `docs/reports/npm-audit-before.json` and `docs/reports/npm-audit-after.json`).

---

## Resolved in Prompt 02

| Package                   | Advisory                                        | Action                                                       |
| ------------------------- | ----------------------------------------------- | ------------------------------------------------------------ |
| `next@14.2.35` (critical) | GHSA-9g9p-9gw9-jx7f and 24 related Next.js CVEs | Upgraded to `next@15.5.29` — all Next.js advisories resolved |

**Before:** 28 vulnerabilities (1 critical, 4 high, 23 moderate)
**After:** 27 vulnerabilities (0 critical, 4 high, 23 moderate)

---

## Remaining — Accepted Risk

### bigint-buffer (High)

- **Advisory:** GHSA-3gc7-fjrx-p6mg — Buffer Overflow via `toBigIntLE()`
- **Source:** `bigint-buffer` → `@solana/buffer-layout-utils` → `@solana/spl-token` → `@raydium-io/raydium-sdk-v2`
- **Fix available via audit fix?** Yes, but `npm audit fix --force` would downgrade `@solana/spl-token` to `0.1.8` — a major breaking change incompatible with Raydium SDK v2.
- **Decision: ACCEPTED (mitigated)**
  - `bigint-buffer` is used only server-side within Raydium's internal liquidity math, never to process untrusted external byte buffers.
  - Input to these code paths comes from validated on-chain data fetched via `@solana/web3.js`, not from user-supplied strings.
  - Upgrading `@solana/spl-token` would require a full Raydium SDK migration (blocked per R8/R-larangan: do not replace `@raydium-io/raydium-sdk-v2`).
  - This risk will be re-evaluated when `@raydium-io/raydium-sdk-v2` exits alpha and ships a version that depends on a patched `bigint-buffer`.
- **Tracking:** Phase 09 / 10 re-audit gate.

### @raydium-io/raydium-sdk-v2 alpha (Moderate, transitive)

- **Advisory:** Transitive via `@solana/spl-token`, `@solana/web3.js`, `@solana/buffer-layout-utils`
- **Package state:** `0.2.45-alpha` — actively developed, no stable release yet.
- **Decision: ACCEPTED (monitored)**
  - No upgrade path that preserves API compatibility exists.
  - The SDK is used for CPMM liquidity operations with server-side validation guards; no raw user input is passed to affected code paths.
  - Will be upgraded when a non-alpha release ships with patched dependencies.

### @solflare-wallet/sdk (Moderate, transitive uuid)

- **Advisory:** Moderate via deprecated `uuid` version.
- **Decision: ACCEPTED**
  - `@solflare-wallet/sdk` is used only for the Solflare wallet adapter UI integration, not for cryptographic operations.
  - No upgrade available without breaking the wallet adapter API.

---

## Overrides Retained

The following `package.json` overrides are kept because they patch transitive vulnerabilities without breaking API contracts:

| Override                   | Reason                                                              |
| -------------------------- | ------------------------------------------------------------------- |
| `follow-redirects@^1.16.3` | Patches SSRF vulnerability in older follow-redirects transitive dep |
| `form-data@^4.0.6`         | Patches moderate vulnerability in older form-data                   |
| `lodash@^4.18.1`           | Patches prototype pollution in older lodash                         |
| `ws@^8.23.1`               | Patches DoS vulnerability in older ws                               |
| `browserslist@^4.29.6`     | Patches moderate vulnerability                                      |
| `postcss@^8.5.34`          | Patches moderate vulnerability                                      |
| `axios@^1.19.1`            | Patches SSRF/CSRF in older axios                                    |

No overrides were removed in this phase (all remain necessary).
