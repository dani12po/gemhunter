/**
 * POST /api/csp-report
 *
 * Receives Content-Security-Policy violation reports from the browser.
 * Rate-limited (20 req/min per IP) to prevent log flooding.
 * Logs a brief, PII-free summary: blocked URI + violated directive only.
 * Never logs the full document URI, referrer, or any user identifier.
 */

import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, getClientIp } from '@/lib/security/rateLimit';
import { RATE_LIMITS } from '@/lib/security/rateLimits';
import { log } from '@/lib/log';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface CspReport {
  'csp-report'?: {
    'blocked-uri'?: string;
    'violated-directive'?: string;
    'effective-directive'?: string;
  };
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  const ip = getClientIp(req);
  const cfg = RATE_LIMITS['csp-report'];
  const rl = checkRateLimit('csp-report', ip, cfg.max, cfg.windowMs);
  if (!rl.allowed) {
    return new NextResponse(null, { status: 429 });
  }

  try {
    const body = (await req.json()) as CspReport;
    const report = body['csp-report'];
    if (report) {
      // Log only directive + blocked-URI (no document-uri, referrer, user data)
      const directive = report['effective-directive'] ?? report['violated-directive'] ?? 'unknown';
      const blocked = report['blocked-uri'] ?? 'unknown';
      // Truncate to prevent log injection
      log.warn('csp-violation', {
        route: '/api/csp-report',
        directive: String(directive).slice(0, 100),
        blocked: String(blocked).slice(0, 200),
      });
    }
  } catch {
    // Malformed body — ignore silently
  }

  return new NextResponse(null, { status: 204 });
}
