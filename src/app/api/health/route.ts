/**
 * GET /api/health
 *
 * Public health endpoint (T4). Returns:
 * { status: 'ok'|'degraded', version, uptime, deps: { rpc, redis, ollama } }
 *
 * Each dependency check has a 2-second timeout.
 * No sensitive data is returned.
 */

import { NextResponse } from 'next/server';
import { log } from '@/lib/log';
import { getProviderStatusSummary } from '@/lib/providers/status';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const START_TIME = Date.now();

async function checkWithTimeout<T>(
  fn: () => Promise<T>,
  fallback: T,
): Promise<T> {
  return Promise.race([
    fn(),
    new Promise<T>((resolve) => setTimeout(() => resolve(fallback), 2000)),
  ]);
}

async function checkRpc(): Promise<boolean> {
  const url = process.env.SOLANA_RPC_URL ?? process.env.NEXT_PUBLIC_RPC_URL;
  if (!url) return false;
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'getHealth' }),
    });
    if (!res.ok) return false;
    const data = (await res.json()) as { result?: unknown; error?: unknown };
    return data.result === 'ok' || data.error == null;
  } catch {
    return false;
  }
}

async function checkRedis(): Promise<boolean> {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return false;
  try {
    const res = await fetch(`${url}/ping`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    return res.ok;
  } catch {
    return false;
  }
}

async function checkOllama(): Promise<boolean | null> {
  const baseUrl = process.env.OLLAMA_BASE_URL;
  if (!baseUrl) return null; // not configured — not applicable
  try {
    const res = await fetch(`${baseUrl}/api/tags`);
    return res.ok;
  } catch {
    return false;
  }
}

export async function GET(): Promise<NextResponse> {
  try {
    const [rpc, redis, ollama] = await Promise.all([
      checkWithTimeout(checkRpc, false),
      checkWithTimeout(checkRedis, false),
      checkWithTimeout(checkOllama, null),
    ]);

    const hasConfiguredDeps =
      !!(process.env.SOLANA_RPC_URL ?? process.env.NEXT_PUBLIC_RPC_URL);

    const status = hasConfiguredDeps && !rpc ? 'degraded' : 'ok';

    // Provider status — best-effort ephemeral circuit breaker state.
    // No API keys or sensitive URLs are included.
    const providers = getProviderStatusSummary();

    return NextResponse.json(
      {
        status,
        version: process.env.npm_package_version ?? '1.0.0',
        uptime: Math.floor((Date.now() - START_TIME) / 1000),
        deps: { rpc, redis, ollama },
        providers,
      },
      {
        headers: {
          'Cache-Control': 'no-store',
          'X-Content-Type-Options': 'nosniff',
        },
      },
    );
  } catch (err) {
    log.error('health: unexpected error', err);
    return NextResponse.json(
      { status: 'degraded', error: 'Health check failed' },
      { status: 503, headers: { 'Cache-Control': 'no-store' } },
    );
  }
}
