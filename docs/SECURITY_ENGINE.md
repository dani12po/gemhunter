# Security Engine (Token Risk Analysis)

On-chain risk checks for Solana tokens. Source: `src/lib/scanner/riskAnalyzer.ts` (legacy + V2), `src/lib/chain/solana/` metadata reads.

## Checks

| Check                                | Method                                        | Finding ID                | Severity      |
| ------------------------------------ | --------------------------------------------- | ------------------------- | ------------- |
| Mint authority active                | `getMint()` → `mintAuthority !== null`        | `MINT_AUTHORITY_ACTIVE`   | high          |
| Freeze authority active              | `getMint()` → `freezeAuthority !== null`      | `FREEZE_AUTHORITY_ACTIVE` | medium        |
| Top-10 holder concentration          | `getTokenLargestAccounts()` vs supply         | concentration thresholds  | high if >80%  |
| Token metadata (name/symbol/socials) | Metaplex token metadata / DexScreener profile | missing-socials flag      | informational |
| Liquidity depth / pool age / socials | market data thresholds                        | flags in legacy analyzer  | medium/low    |

Legacy `analyzeTokenRisk` (deprecated) and `analyzeTokenRiskV2` (current) both produce a structured report. V2 returns a `RiskReport` with `RiskFinding[]`, each carrying `severity`, `category`, `title`, `description`, `evidence`, `confidence`, `observedAt`.

## Evidence

Every finding embeds concrete evidence, e.g.:

```json
{
  "id": "MINT_AUTHORITY_ACTIVE",
  "severity": "high",
  "category": "contract",
  "title": "Mint authority active",
  "description": "Token supply can be increased at any time by the mint authority holder.",
  "evidence": { "mintAuthority": "<base58 pubkey>" },
  "confidence": 1,
  "observedAt": 1234567890000
}
```

## Confidence levels

- `confidence: 1` — on-chain fact read directly from the mint account (mint/freeze authority). Cannot be spoofed by market data.
- Holder concentration confidence depends on `getTokenLargestAccounts` returning; on RPC error the engine falls back to any market-feed figure or 0, and flags `[!] Gagal verifikasi on-chain`.
- Market-data-derived checks (liquidity, age, socials) have lower trust — the source is an aggregator.

## Known false positives / false negatives

1. **Integer division precision loss (top10HolderPercent)** — the on-chain estimate computes `(totalLargest * 100n) / supply` with integer division. Concentrations below 1% truncate to 0 (e.g. 3 of 1000 tokens → 0, not 0.3%). This _understates_ small concentrations (false negative on low concentration, never a false positive) and makes the 20%/40% thresholds coarse-grained. Documented in code comments in `riskAnalyzer.ts`.
2. **Largest accounts ≠ distinct holders** — `getTokenLargestAccounts` returns token accounts, not owners; a user with multiple wallets/accounts (or an AMM pool account) appears as a single large account. Pool LP accounts can inflate the concentration figure (false positive); one owner with many small accounts is invisible (false negative).
3. **No honeypot detection** — the engine cannot determine whether a token is actually sellable; a token can pass all checks and still be untradeable via contract-level restrictions on other programs.
4. **Liquidity lock evidence is always missing** — no lock/escrow data source is wired, so `calculateRiskScore` unconditionally adds 20 pts of conservative risk. Every token's risk score is inflated by at least 20 points until a lock-data source exists.
5. **Revoked authority is not proof of safety** — a renounced mint only means new supply cannot be minted; existing concentration, unlocked LP, and honeypot risks remain.
6. **Metadata can lie** — name/symbol/socials come from creator-controlled metadata; presence of socials is a weak positive signal only.

## Burn-liquidity guard

The `/burn-liquidity` page only allows burning tokens whose mint authority matches the known Raydium CPMM program (Phase 02 fix for SEC-01). This restricts the feature to Raydium CPMM LP tokens; burning other DEX LP tokens is not supported.
