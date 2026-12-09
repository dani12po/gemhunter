# ADR-007: Local AI and Self-Hosted Workers

| Field | Value |
|---|---|
| **Status** | ACCEPTED |
| **Date** | 2026-12-09 |
| **Deciders** | Engineering lead |

## Context

GEM HUNTER requires AI inference for token analysis summaries, opportunity scoring explanations, and smart-money narrative generation. Options considered:

1. **Cloud AI APIs** (OpenAI, Anthropic, Gemini) — require paid API keys, latency is acceptable, but violate the zero-cost-first mandate and require embedding secrets.
2. **Ollama on Vercel** — not feasible. Vercel serverless functions have a 50 MB code size limit and no persistent process model; Ollama requires a persistent daemon.
3. **External Ollama endpoint** — user-deployable on any machine (laptop, VPS, Raspberry Pi). GEM HUNTER calls the endpoint over HTTP. No secrets in the codebase.
4. **Deterministic offline analyzer** — no model required; produces structured output from rule-based logic. Always available, zero cost, zero latency.

## Decision

AI inference uses one of two paths, tried in order:

1. **External Ollama endpoint** — configured via `OLLAMA_BASE_URL` environment variable (server-side only, never `NEXT_PUBLIC_`). If not configured or unreachable, fall through to path 2.
2. **Deterministic offline analyzer** — rule-based structured analysis using the same evidence objects as the AI path. Clearly labeled "Offline Analysis" in the UI.

API key AI services (OpenAI, etc.) are **opt-in via environment variable** and are **never required**. No AI API key is bundled or hardcoded.

```
OLLAMA_BASE_URL=http://localhost:11434   # optional, self-hosted
OPENAI_API_KEY=sk-...                    # optional, opt-in only
```

The AI layer calls the Intelligence Engine to get structured evidence; it passes that evidence to the model (or deterministic analyzer). The AI layer **does not call provider APIs directly**.

## Consequences

**Positive:**
- Zero mandatory AI cost — the platform works without any AI service.
- Users who want better AI output can run Ollama locally or on a VPS.
- No proprietary API keys in the repository.
- Deterministic path is fast, testable, and consistent.

**Negative / risks:**
- AI output quality depends on user's local hardware and model choice.
- Ollama availability varies — users on mobile or low-power devices may always fall through to deterministic path.
- Self-hosted Ollama introduces an external dependency on user-managed infrastructure.

## Implementation notes

- `src/lib/ai/` — AI orchestration layer.
- `OLLAMA_BASE_URL` checked server-side in AI route handlers.
- Deterministic analyzer fallback lives in `src/lib/ai/` (or `src/lib/intelligence/`).
- AI features must be clearly labeled as AI-generated vs. deterministic.
