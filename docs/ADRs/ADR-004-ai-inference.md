# ADR-004: AI Inference Layer

**Status:** Accepted  
**Date:** 2025-01-01  
**Deciders:** GEM HUNTER architecture team

---

## Context

GEM HUNTER plans an AI Research module that can answer questions about tokens, interpret risk findings, and summarize on-chain activity. We must decide how to run inference: third-party API (OpenAI, Anthropic, etc.) or local/self-hosted models.

Third-party AI APIs raise three concerns:

1. **Privacy:** wallet addresses and trading activity sent to external servers.
2. **Cost and quota:** API fees accumulate with user scale; quota management is non-trivial.
3. **Hallucination without grounding:** LLMs can fabricate token facts that look credible.

---

## Decision

**Inference approach:** Self-hosted or local inference only in production, with no third-party AI API calls without explicit user consent at the point of use. If a third-party API is used (e.g. during development or as an opt-in feature), it must be clearly disclosed to the user before the request is sent, and the user must confirm.

**Evidence-grounded outputs only:** Every AI-generated statement about a token or transaction must cite at least one on-chain or market data source that was fetched for that specific request. The model's training knowledge is insufficient — it may be months out of date for newly launched tokens. AI outputs that cannot be grounded in fetched data must be clearly labeled as speculative.

**Wallet data exclusion:** No private key material, seed phrases, or unencrypted wallet mnemonics may appear in the AI context window at any time. Wallet addresses may appear only as identifiers needed for the specific query (e.g. "summarize the activity of wallet X"), and only after the user explicitly initiates the query.

**Quota by subscription tier:**

| Plan    | AI queries/day |
| ------- | -------------- |
| Free    | 3              |
| Starter | 50             |
| Pro     | 150            |
| Elite   | 400            |

Quota resets at midnight UTC. Quota enforcement is done server-side (Phase 07 MCP gateway), not client-side.

**Deployment timeline:**

- Phase 02: stub only — AI module returns a not-implemented error.
- Phase 05: local inference layer integrated. Model selection TBD (candidate: Llama 3 8B via llama.cpp or Ollama).
- Phase 07: AI queries routed through MCP gateway with quota tracking per subscription key.

---

## Consequences

### Positive

- No wallet or trading data leaves the user's control without explicit consent.
- Local inference eliminates per-query API costs at scale.
- Evidence grounding reduces the risk of presenting fabricated token facts as real intelligence.
- Quota by tier creates a natural monetization lever.

### Negative

- Local inference requires compute resources. If hosted, the server must have adequate GPU/CPU for model inference latency to be acceptable.
- Self-hosted models have lower capability ceilings than frontier API models (GPT-4, Claude 3). The tradeoff is privacy over raw capability.
- Building an evidence-grounding pipeline (fetch data → inject into prompt → verify citations) is non-trivial engineering work (Phase 05).

---

## Related ADRs

- ADR-005: subscription contract (quota tiers)
- ADR-006: MCP auth/quota (gateway enforcement)
- ADR-007: security boundaries (no key exposure)
