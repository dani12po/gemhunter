# ADR-001: Unified Intelligence Engine

| Field | Value |
|---|---|
| **Status** | ACCEPTED |
| **Date** | 2026-12-09 |
| **Deciders** | Engineering lead |

## Context

GEM HUNTER currently has domain logic scattered across three execution contexts:

- **UI layer** (`src/app/`, React components, hooks) — scoring, red-flag detection, risk labeling.
- **REST API layer** (`src/app/api/`) — market fetch, risk analysis, AI summarization.
- **MCP layer** (`src/lib/mcp/`) — separate handler implementations that duplicate some market and risk logic.

This scatter means a bug fix or a business-rule change must be applied in multiple places. It also means MCP and API consumers cannot guarantee they are seeing identical results, which breaks the platform's trust model.

## Decision

All domain logic (scoring, risk analysis, market normalization, opportunity detection) lives in `src/lib/domain/` and `src/lib/intelligence/`. It is **not** duplicated in route handlers, React components, or MCP handlers.

- Route handlers (`src/app/api/**`) are thin: validate input, call a service, serialize output.
- React components call hooks; hooks call API routes. No business logic in components.
- MCP handlers call the same service functions that the REST API calls.
- AI summaries are generated from structured evidence objects produced by the intelligence engine — not from raw strings.

```
Access Layer  →  Intelligence Engine  →  Data Layer
  Web App            Market Service        DexScreener adapter
  REST API     →     Risk Service      →   Solana RPC adapter
  MCP Gateway        Portfolio Service     Cache
  CLI/Worker         AI Service            Provenance tracker
```

## Consequences

**Positive:**
- One place to fix a bug or update a rule.
- MCP, API, and Web always return consistent results.
- Easier to test: service functions are pure or have mockable adapters.

**Negative / risks:**
- Initial migration work: existing UI-only logic must be lifted into service layer incrementally.
- Route handlers become a thin serialization layer — developers must resist adding logic there.

## Implementation notes

- `src/lib/domain/` — shared data contracts (types, provenance, identity).
- `src/lib/intelligence/` — service modules (to be built in Phase 03+).
- Existing `src/lib/scanner/`, `src/lib/market/` are not removed; they become internal implementation details of the intelligence engine.
