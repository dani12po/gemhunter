/**
 * POST /api/mcp/call
 *
 * Main MCP gateway endpoint. Handles authentication, plan gating,
 * quota enforcement, rate limiting, and dispatch to tool handlers.
 *
 * Security:
 * - Never logs wallet address or sensitive params
 * - All results sanitized via sanitizeMcpOutput
 * - Entitlement always verified server-side from HMAC proof
 * - All swap tools return prepared data only — never sign or broadcast
 */

import { NextRequest, NextResponse } from 'next/server';
import { randomUUID } from 'crypto';
import type { McpTool, McpResponse } from '../../../../lib/mcp/types';
import { getCatalogueEntry, isPlanSufficient } from '../../../../lib/mcp/catalogue';
import { mcpQuotaManager } from '../../../../lib/mcp/quota';
import { verifyMcpAuth } from '../../../../lib/mcp/auth';
import { sanitizeMcpOutput } from '../../../../lib/mcp/sanitizer';
import { checkRateLimit, getClientIp } from '../../../../lib/security/rateLimit';
import { RATE_LIMITS } from '../../../../lib/security/rateLimits';
import { handleChains } from '../../../../lib/mcp/handlers/chains';
import { handleTokens } from '../../../../lib/mcp/handlers/tokens';
import { handleWallet } from '../../../../lib/mcp/handlers/wallet';
import { handleScanner } from '../../../../lib/mcp/handlers/scanner';
import { handleSwap } from '../../../../lib/mcp/handlers/swap';
import { handleSubscription } from '../../../../lib/mcp/handlers/subscription';
import type { AiPlan } from '../../../../lib/ai/types';

// Maximum serialized size of the `params` object (10 KB).
// Guards against oversized payloads reaching tool handlers (DoS / memory pressure).
const MAX_PARAMS_BYTES = 10 * 1024;

const BASE_HEADERS = {
  'Cache-Control': 'no-store',
  'Content-Security-Policy': "default-src 'none'",
};

// ─── Per-wallet rate limit: 60 req/min · per-IP: 100 req/min (RATE_LIMITS table) ─

const WALLET_RATE_MAX = RATE_LIMITS['mcp/call:wallet'].max;
const IP_RATE_MAX = RATE_LIMITS['mcp/call:ip'].max;
const WALLET_RATE_WINDOW_MS = RATE_LIMITS['mcp/call:wallet'].windowMs;
const IP_RATE_WINDOW_MS = RATE_LIMITS['mcp/call:ip'].windowMs;

function getClientIpInline(req: NextRequest): string {
  return getClientIp(req);
}

function errorResponse(
  tool: string | undefined,
  code: McpResponse['error'] extends undefined ? never : NonNullable<McpResponse['error']>['code'],
  message: string,
  status: number,
  extra?: {
    retryAfter?: number;
    upgradeUrl?: string;
    quotaRemaining?: number;
    quotaResetAt?: number;
  },
): NextResponse {
  const requestId = randomUUID();
  const body: McpResponse = {
    tool: (tool ?? 'unknown') as McpTool,
    success: false,
    error: { code, message, ...extra },
    metadata: {
      requestId,
      timestamp: Date.now(),
      quotaRemaining: extra?.quotaRemaining,
      quotaResetAt: extra?.quotaResetAt,
    },
  };
  const headers = new Headers(BASE_HEADERS);
  headers.set('X-Request-Id', requestId);
  return NextResponse.json(body, { status, headers });
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  // ── 1. Parse body ──────────────────────────────────────────────────────────
  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return errorResponse(undefined, 'INVALID_PARAMS', 'Request body must be valid JSON', 400);
  }

  const tool = body.tool as string | undefined;
  if (!tool) {
    return errorResponse(undefined, 'INVALID_PARAMS', 'Missing required field: tool', 400);
  }

  // ── 2. Look up tool in catalogue ───────────────────────────────────────────
  const toolDef = getCatalogueEntry(tool as McpTool);
  if (!toolDef) {
    return errorResponse(tool, 'TOOL_NOT_FOUND', `Tool '${tool}' not found in catalogue`, 404);
  }

  // ── 2b. Input size guard: reject oversized params before dispatch ─────────
  // Guards against oversized payloads (e.g. 100 KB strings) reaching handlers.
  const rawParams = body.params;
  if (rawParams !== undefined && rawParams !== null) {
    let serialized: string | undefined;
    try {
      serialized = JSON.stringify(rawParams);
    } catch {
      return errorResponse(tool, 'INVALID_PARAMS', 'params must be JSON-serializable', 400);
    }
    if (serialized !== undefined && serialized.length > MAX_PARAMS_BYTES) {
      return errorResponse(
        tool,
        'INVALID_PARAMS',
        `params payload exceeds ${MAX_PARAMS_BYTES} bytes limit`,
        400,
      );
    }
  }

  // ── 3. Authenticate ────────────────────────────────────────────────────────
  // Token sources: body `token` or `Authorization: Bearer <proof>`.
  const authHeader = req.headers.get('authorization') ?? '';
  const bearerToken = authHeader.toLowerCase().startsWith('bearer ')
    ? authHeader.slice(7).trim()
    : '';
  const token = typeof body.token === 'string' && body.token ? body.token : bearerToken;
  if (!token) {
    return errorResponse(tool, 'AUTH_REQUIRED', 'Missing auth token', 401);
  }
  const entitlement = verifyMcpAuth(token);
  if (!entitlement) {
    return errorResponse(tool, 'AUTH_INVALID', 'Auth token is invalid or expired', 401);
  }
  if (!entitlement.isActive) {
    return errorResponse(tool, 'AUTH_INVALID', 'Subscription is not active', 401);
  }

  // ── 4. Wallet identity: proof.sub is the single source of truth (GH-S02) ──
  // The body `walletAddress` field is legacy. If present it MUST match the
  // signed-in wallet, otherwise the request is rejected as an identity forgery.
  const walletAddress = entitlement.sub;
  const bodyWallet = typeof body.walletAddress === 'string' ? body.walletAddress : '';
  if (bodyWallet && bodyWallet !== walletAddress) {
    return errorResponse(
      tool,
      'AUTH_INVALID',
      'walletAddress does not match the authenticated wallet',
      401,
    );
  }

  const plan = entitlement.plan as AiPlan;

  // ── 5. Plan check ──────────────────────────────────────────────────────────
  if (!isPlanSufficient(plan, toolDef.minPlan)) {
    return errorResponse(
      tool,
      'PLAN_REQUIRED',
      `Tool '${tool}' requires plan '${toolDef.minPlan}' or higher`,
      403,
      { upgradeUrl: '/subscription' },
    );
  }

  // ── 6. Tool supported check ────────────────────────────────────────────────
  if (!toolDef.supported) {
    return errorResponse(tool, 'NOT_SUPPORTED', `Tool '${tool}' is not yet implemented`, 501);
  }

  // ── 7. Quota check ─────────────────────────────────────────────────────────
  const quota = await mcpQuotaManager.check(walletAddress, plan, toolDef.quotaCost);
  if (!quota.allowed) {
    const retryAfter = Math.ceil((quota.resetAt - Date.now()) / 1000);
    return errorResponse(tool, 'QUOTA_EXCEEDED', 'Daily MCP quota exceeded', 429, {
      retryAfter,
      upgradeUrl: '/subscription',
      quotaRemaining: 0,
      quotaResetAt: quota.resetAt,
    });
  }

  // ── 8. IP rate limit ───────────────────────────────────────────────────────
  const ip = getClientIpInline(req);
  const ipCheck = checkRateLimit('mcp-call-ip', ip, IP_RATE_MAX, IP_RATE_WINDOW_MS);
  if (!ipCheck.allowed) {
    const retryAfter = Math.ceil((ipCheck.resetAt - Date.now()) / 1000);
    return errorResponse(tool, 'RATE_LIMITED', 'IP rate limit exceeded', 429, { retryAfter });
  }

  // ── 9. Wallet rate limit ───────────────────────────────────────────────────
  const walletCheck = checkRateLimit(
    'mcp-call-wallet',
    walletAddress,
    WALLET_RATE_MAX,
    WALLET_RATE_WINDOW_MS,
  );
  if (!walletCheck.allowed) {
    const retryAfter = Math.ceil((walletCheck.resetAt - Date.now()) / 1000);
    return errorResponse(tool, 'RATE_LIMITED', 'Wallet rate limit exceeded', 429, { retryAfter });
  }

  // ── 10. Consume quota ──────────────────────────────────────────────────────
  await mcpQuotaManager.consume(walletAddress, plan, toolDef.quotaCost);
  const updatedQuota = await mcpQuotaManager.getStatus(walletAddress, plan);

  // ── 11. Build McpRequest ───────────────────────────────────────────────────
  const params =
    body.params !== null && typeof body.params === 'object' && !Array.isArray(body.params)
      ? (body.params as Record<string, unknown>)
      : {};

  const mcpReq = {
    tool: tool as McpTool,
    params,
    walletAddress,
    plan,
  };

  // ── 12. Dispatch with timeout ──────────────────────────────────────────────
  let response: McpResponse;
  try {
    const namespace = tool.split('.')[0];
    const dispatchPromise = (async () => {
      switch (namespace) {
        case 'chains':
          return handleChains(mcpReq);
        case 'tokens':
          return handleTokens(mcpReq);
        case 'wallet':
          return handleWallet(mcpReq);
        case 'scanner':
          return handleScanner(mcpReq);
        case 'swap':
          return handleSwap(mcpReq);
        case 'subscription':
          return handleSubscription(mcpReq);
        default:
          return {
            tool: mcpReq.tool,
            success: false,
            error: {
              code: 'TOOL_NOT_FOUND' as const,
              message: `No handler for namespace: ${namespace}`,
            },
            metadata: { requestId: randomUUID(), timestamp: Date.now() },
          } satisfies McpResponse;
      }
    })();

    const timeoutPromise = new Promise<McpResponse>((_, reject) =>
      setTimeout(() => reject(new Error('TIMEOUT')), toolDef.timeoutMs),
    );

    response = await Promise.race([dispatchPromise, timeoutPromise]);
  } catch (e) {
    if (e instanceof Error && e.message === 'TIMEOUT') {
      return errorResponse(tool, 'UPSTREAM_ERROR', 'Tool handler timed out', 504);
    }
    return errorResponse(tool, 'INTERNAL_ERROR', 'Unexpected error', 500);
  }

  // ── 13. Sanitize output ────────────────────────────────────────────────────
  if (response.data !== undefined) {
    response = { ...response, data: sanitizeMcpOutput(response.data) };
  }

  // ── 14. Add metadata and return ────────────────────────────────────────────
  response = {
    ...response,
    metadata: {
      ...response.metadata,
      quotaRemaining: updatedQuota.remaining,
      quotaResetAt: updatedQuota.resetAt,
    },
  };

  const requestId = response.metadata.requestId;
  const headers = new Headers(BASE_HEADERS);
  headers.set('X-Request-Id', requestId);
  headers.set('X-Quota-Remaining', String(updatedQuota.remaining));

  const status = response.success ? 200 : httpStatusForCode(response.error?.code);
  return NextResponse.json(response, { status, headers });
}

function httpStatusForCode(code: string | undefined): number {
  switch (code) {
    case 'AUTH_REQUIRED':
    case 'AUTH_INVALID':
      return 401;
    case 'PLAN_REQUIRED':
      return 403;
    case 'TOOL_NOT_FOUND':
      return 404;
    case 'NOT_SUPPORTED':
      return 501;
    case 'QUOTA_EXCEEDED':
    case 'RATE_LIMITED':
      return 429;
    case 'INVALID_PARAMS':
      return 400;
    case 'UPSTREAM_ERROR':
      return 502;
    case 'INTERNAL_ERROR':
      return 500;
    default:
      return 500;
  }
}

// ─── CORS: restrictive pre-flight — never a wildcard on this authenticated endpoint ──

export async function OPTIONS(_req: NextRequest): Promise<NextResponse> {
  return new NextResponse(null, {
    status: 204,
    headers: {
      'Access-Control-Allow-Origin': process.env.ALLOWED_ORIGIN ?? 'https://gemhunter.app',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Max-Age': '86400',
      Vary: 'Origin',
    },
  });
}
