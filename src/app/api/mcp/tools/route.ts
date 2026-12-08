/**
 * GET /api/mcp/tools
 *
 * Public endpoint returning the tool catalogue.
 * No auth required. Schemas omitted to keep response concise.
 * Cache-Control: public, 1 hour (catalogue changes only on deploy).
 */

import { NextResponse } from 'next/server';
import { MCP_CATALOGUE } from '../../../../lib/mcp/catalogue';

export const dynamic = 'force-dynamic';

export async function GET(): Promise<NextResponse> {
  const tools = MCP_CATALOGUE.map((t) => ({
    name: t.name,
    description: t.description,
    riskClass: t.riskClass,
    minPlan: t.minPlan,
    quotaCost: t.quotaCost,
    timeoutMs: t.timeoutMs,
    sideEffects: t.sideEffects,
    supported: t.supported,
  }));

  return NextResponse.json(
    { tools, count: tools.length },
    {
      headers: {
        'Cache-Control': 'public, max-age=3600',
      },
    },
  );
}
