/**
 * /api/ai/inference — restricted endpoint (GH-S04).
 *
 * POST: removed — returns 405 Method Not Allowed.
 *       Callers must use /api/ai/analyze instead.
 *
 * GET:  health check only — returns { available: boolean }.
 *       Rate-limited to 10 requests/minute per IP.
 *       Does NOT expose model name or any server detail.
 */

import { NextResponse } from 'next/server';
import { checkRateLimit } from '@/lib/security/rateLimit';
import { checkOllamaHealth } from '@/lib/ai/ollamaServer';
import { log } from '@/lib/log';

function getClientIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  const realIp = request.headers.get('x-real-ip');
  if (realIp) return realIp.trim();
  return 'unknown';
}

/** GET — lightweight health check: is Ollama reachable? No model info returned. */
export async function GET(request: Request): Promise<NextResponse> {
  const ip = getClientIp(request);
  const rl = checkRateLimit('ai-inference-health', ip, 10, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });
  }

  log.info('ai/inference: health check');
  const available = await checkOllamaHealth();
  return NextResponse.json({ available });
}

/** POST — endpoint removed. Use /api/ai/analyze. */
export async function POST(): Promise<NextResponse> {
  return NextResponse.json(
    { error: 'Endpoint removed: use /api/ai/analyze' },
    { status: 405, headers: { Allow: 'GET' } },
  );
}
