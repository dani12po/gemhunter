/**
 * src/lib/api/respond.ts
 *
 * Uniform API response helpers (T2).
 * Applies to all routes EXCEPT /api/mcp/* which has its own public contract (R6).
 *
 * Shape:
 *   Success: NextResponse with the data payload + X-Request-Id header.
 *   Error:   NextResponse with { error: { code, message, requestId } } + X-Request-Id header.
 *
 * requestId: taken from incoming X-Request-Id header when present, or a fresh UUID.
 */

import { NextResponse, type NextRequest } from 'next/server';
import { randomUUID } from 'crypto';

export const API_BASE_HEADERS: Record<string, string> = {
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
};

/** Extract or generate a request ID. */
export function getRequestId(req?: Request | NextRequest): string {
  if (req) {
    const existing = req.headers.get('x-request-id');
    if (existing) return existing;
  }
  return randomUUID();
}

/**
 * Successful response. The data payload is sent as JSON.
 * Merges API_BASE_HEADERS + X-Request-Id into the response.
 */
export function ok(
  data: unknown,
  requestId: string,
  init?: ResponseInit & { extraHeaders?: Record<string, string> },
): NextResponse {
  const headers = new Headers({
    ...API_BASE_HEADERS,
    ...(init?.extraHeaders ?? {}),
    'X-Request-Id': requestId,
  });
  if (init?.headers) {
    new Headers(init.headers as HeadersInit).forEach((v, k) => headers.set(k, v));
  }
  return NextResponse.json(data, { ...init, headers });
}

/**
 * Error response with uniform shape:
 * { error: { code, message, requestId, ...extra } }
 */
export function fail(
  code: string,
  message: string,
  status: number,
  requestId: string,
  extra?: Record<string, unknown>,
): NextResponse {
  const headers = new Headers({
    ...API_BASE_HEADERS,
    'X-Request-Id': requestId,
  });
  return NextResponse.json(
    { error: { code, message, requestId, ...extra } },
    { status, headers },
  );
}
