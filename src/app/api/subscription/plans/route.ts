/**
 * GET /api/subscription/plans
 *
 * Public endpoint. Returns static plan definitions.
 * No auth required. Cache-Control: public, max-age=3600.
 */

import { NextResponse } from 'next/server';
import type { PlanDefinition } from '@/lib/subscription/types';

const PLANS: PlanDefinition[] = [
  {
    id:               'free',
    displayName:      'Free',
    priceUsd:         '0',
    periodDays:       0,
    aiRequestsPerDay: 3,
    description:      'Basic gem discovery with no payment required.',
    features: [
      'Basic multi-chain discovery',
      'Basic risk indicators',
      '3 AI requests/day',
      '10 watchlist assets',
      '2 wallet watchlists',
      '24-hour token history',
    ],
  },
  {
    id:               'starter',
    displayName:      'Starter',
    priceUsd:         '4.99',
    periodDays:       7,
    aiRequestsPerDay: 20,
    description:      '7-day access pass for explorers getting started.',
    note:             '7-day access pass. Non-renewing. Must repurchase after expiry.',
    features: [
      'Higher scan refresh (Standard)',
      '7-day token history',
      '20 AI requests/day',
      '50 watchlist assets',
      '10 wallet watchlists',
      'Read-only MCP (100 calls/day)',
    ],
  },
  {
    id:               'pro',
    displayName:      'Pro',
    priceUsd:         '19.99',
    periodDays:       30,
    aiRequestsPerDay: 100,
    description:      'Full-featured plan for active gem hunters.',
    isPopular:        true,
    features: [
      'Advanced multi-chain scanner (Fast refresh)',
      '30-day token history',
      '100 AI requests/day',
      '250 watchlist assets',
      '50 wallet watchlists',
      'Read + prepare MCP (1,000 calls/day)',
      'Transaction preparation (no signing)',
    ],
  },
  {
    id:               'elite',
    displayName:      'Elite',
    priceUsd:         '99',
    periodDays:       30,
    aiRequestsPerDay: 400,
    description:      'Maximum quotas for power users and automation.',
    features: [
      'Priority queue (not guaranteed unlimited)',
      '90-day token history',
      '400 AI requests/day',
      '1,000 watchlist assets',
      '200 wallet watchlists',
      'Full MCP automation (5,000 calls/day, spend caps required)',
      'Transaction preparation (no signing)',
      'Advanced + batch security reports',
    ],
  },
];

export async function GET(): Promise<NextResponse> {
  const headers = new Headers({
    'Cache-Control': 'public, max-age=3600',
  });

  return NextResponse.json({ plans: PLANS }, { headers });
}
