# ADR-008: MCP Protocol Compliance

**Status:** PLANNED  
**Date:** 2025-01  
**Authors:** GEM HUNTER Engineering

---

## Context

GEM HUNTER exposes a tool-calling interface at `/api/mcp/call` that allows AI agents and automation tools to access intelligence data. This endpoint was originally named after the Model Context Protocol (MCP) and uses similar concepts (tool names, params, structured responses).

However, the current implementation is a **custom JSON HTTP gateway** — it is not built on the official `@modelcontextprotocol/sdk` and does not implement the MCP Streamable HTTP transport specification. It has never been tested against an official MCP client harness.

**Current state:**
- Transport: plain `POST /api/mcp/call` with custom JSON envelope `{ tool, params, token }`
- No MCP initialization handshake
- No `tools/list` endpoint in the MCP wire format
- No session management (stateless per-request auth via HMAC proof tokens)
- No MCP error envelope (`{ code, message }` is custom, not the JSON-RPC 2.0 error shape)
- Not tested with Claude Desktop, Cursor, or any official MCP client

**What works:**
- Authentication (wallet-signed HMAC proofs)
- Per-plan quota enforcement
- Tool dispatch with timeout and rate limiting
- Sanitized output (prompt injection prevention)
- Clear `supported: false` for unimplemented tools

---

## Decision

**PENDING.** No decision has been made. Two options are under evaluation:

### Option A — Implement official MCP SDK (Streamable HTTP)

Adopt `@modelcontextprotocol/sdk` and implement the Streamable HTTP transport. This would include:

1. `GET /api/mcp` — SSE stream for server-sent events
2. `POST /api/mcp` — client messages (initialize, tools/list, tools/call)
3. JSON-RPC 2.0 message envelope
4. MCP initialization protocol (`initialize` / `initialized`)
5. Session management or stateless per-request mode
6. Official error codes (-32xxx range)

**Pros:** Compatible with Claude Desktop, Cursor, and any MCP-compliant client  
**Cons:** Requires significant refactor; SSE transport does not trivially map to Next.js serverless; auth/quota model needs adaptation

### Option B — Keep custom gateway, document clearly

Keep the existing `/api/mcp/call` custom HTTP gateway but:
1. Remove any MCP branding that implies standard compliance
2. Add a prominent disclaimer everywhere it is documented
3. Provide a clear migration path document if Option A is chosen later

**Pros:** No breaking changes; existing integrations continue to work  
**Cons:** Not usable with standard MCP clients; misleading naming persists

---

## Requirements before claiming MCP compliance

If Option A is chosen, the following must all pass before the endpoint is advertised as MCP-compliant:

1. `initialize` / `initialized` handshake succeeds with an official MCP test client
2. `tools/list` returns all tools in the MCP wire format
3. `tools/call` dispatches correctly and returns JSON-RPC 2.0 responses
4. At least one successful end-to-end session with Claude Desktop or Cursor
5. Error codes map to standard JSON-RPC 2.0 codes (-32700 parse, -32600 invalid request, -32601 method not found, -32602 invalid params, -32603 internal)
6. Quota and rate limiting still enforced
7. No private key material leakage in any MCP message
8. Session credentials are scoped, short-lived, and not reusable across clients

---

## Current disclaimer

> **This is a custom JSON HTTP gateway. It is not an implementation of the official MCP Streamable HTTP transport specification.** Official MCP protocol compliance (Option A above) is planned but not yet implemented.

---

## References

- [MCP Specification](https://spec.modelcontextprotocol.io/)
- [modelcontextprotocol/sdk](https://github.com/modelcontextprotocol/sdk)
- GEM HUNTER `/api/mcp/call` route: `src/app/api/mcp/call/route.ts`
- MCP catalogue: `src/lib/mcp/catalogue.ts`
- Unified Tool Registry: `src/lib/intelligence/toolRegistry.ts`
