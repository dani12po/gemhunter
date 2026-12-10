/**
 * Server-only environment validation — single source of truth for all server env vars.
 * Never import this from client components or pages.
 *
 * Usage:
 *   import { serverEnv } from '@/lib/env/server';
 *   const { SOLANA_RPC_URL } = serverEnv;
 */
import 'server-only';

import { z } from 'zod';

const serverSchema = z.object({
  // ─── Solana RPC (server-side, e.g. subscription verifier) ────────────────
  SOLANA_RPC_URL: z.string().url().optional(),

  // ─── Platform fee ─────────────────────────────────────────────────────────
  PLATFORM_FEE_BPS: z.coerce.number().int().min(0).max(1000).default(50),

  // ─── Jupiter ──────────────────────────────────────────────────────────────
  JUPITER_API_KEY: z.string().optional(),

  // ─── Pinata (IPFS upload) ─────────────────────────────────────────────────
  PINATA_JWT: z.string().optional(),
  PINATA_API_KEY: z.string().optional(),
  PINATA_SECRET_API_KEY: z.string().optional(),
  PINATA_GATEWAY_URL: z.string().url().optional(),

  // ─── Subscription verifier ────────────────────────────────────────────────
  SUBSCRIPTION_VERIFIER_SECRET: z
    .string()
    .optional()
    .refine(
      (val) => {
        // In production, must be at least 32 chars
        if (process.env.NODE_ENV === 'production' && (!val || val.length < 32)) {
          return false;
        }
        return true;
      },
      { message: 'SUBSCRIPTION_VERIFIER_SECRET must be at least 32 characters in production' },
    ),

  // ─── AI inference (Ollama, self-hosted) ───────────────────────────────────
  OLLAMA_BASE_URL: z.string().url().optional(),
  OLLAMA_MODEL: z.string().optional(),

  // ─── CORS (MCP gateway) ───────────────────────────────────────────────────
  ALLOWED_ORIGIN: z.string().optional(),

  // ─── Upstash Redis (optional, phase 09) ──────────────────────────────────
  UPSTASH_REDIS_REST_URL: z.string().url().optional(),
  UPSTASH_REDIS_REST_TOKEN: z.string().optional(),

  // ─── Subscription program ─────────────────────────────────────────────────
  MOCK_SUBSCRIPTION_PROGRAM_ID: z.string().optional(),
  MOCK_WALLET_PLAN_MAP: z.string().optional(),
  SUBSCRIPTION_PROGRAM_ID: z.string().optional(),

  // ─── Visitor ID cookie signing (P01) ──────────────────────────────────────
  // HMAC secret for signing the vh_id httpOnly cookie.
  // - Optional in development (cookie is issued unsigned in dev).
  // - Required in production: without it, visitor ID falls back to IP hash.
  // Generate: node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
  VISITOR_COOKIE_SECRET: z
    .string()
    .min(32, 'VISITOR_COOKIE_SECRET must be at least 32 characters')
    .optional(),

  // ─── CSP enforce flag (P01) ───────────────────────────────────────────────
  // Set to "true" to switch from Content-Security-Policy-Report-Only to
  // enforced Content-Security-Policy. Only enable after /api/csp-report
  // shows clean traffic in production. See docs/DEPLOYMENT_CHECKLIST.md.
  CSP_ENFORCE: z
    .string()
    .optional()
    .transform((val) => val === 'true'),
});

function parseServerEnv() {
  const result = serverSchema.safeParse(process.env);
  if (!result.success) {
    const formatted = result.error.issues
      .map((i) => `  ${i.path.join('.')}: ${i.message}`)
      .join('\n');
    throw new Error(`Server environment misconfiguration:\n${formatted}`);
  }

  const env = result.data;

  // Derive SOLANA_RPC_URL default from the active network
  if (!env.SOLANA_RPC_URL) {
    const network = process.env.NEXT_PUBLIC_SOLANA_NETWORK ?? 'devnet';
    env.SOLANA_RPC_URL =
      network === 'mainnet-beta'
        ? (process.env.NEXT_PUBLIC_SOLANA_RPC_URL ?? 'https://api.mainnet-beta.solana.com')
        : 'https://api.devnet.solana.com';
  }

  return env;
}

// Cache the parsed result — this module is imported once per server process.
export const serverEnv = parseServerEnv();

/** Convenience: resolve the active Solana RPC URL for server-side connections. */
export function getServerRpcUrl(): string {
  return serverEnv.SOLANA_RPC_URL!;
}
