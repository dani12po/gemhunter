/**
 * GET /api/trial/status
 *
 * Read-only trial usage for the caller, per premium feature (P06).
 *
 * Response: 200 { features: { [featureId]: { used, remaining, mode } }, plan }
 *
 * Never consumes a use, never returns premium data.
 */

import { NextRequest, NextResponse } from 'next/server';
import { resolveTrialIdentity, trialStatus } from '@/lib/entitlements/trialEngine';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest): Promise<NextResponse> {
  const identity = await resolveTrialIdentity(request);
  const status = await trialStatus(identity);

  const headers = new Headers({ 'Cache-Control': 'no-store' });
  if (identity.setCookieHeader) {
    headers.set('Set-Cookie', identity.setCookieHeader);
  }

  return NextResponse.json(
    { features: status.features, plan: status.plan },
    { headers },
  );
}
