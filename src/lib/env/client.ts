/**
 * Client-side environment validation — single source of truth for NEXT_PUBLIC_* vars.
 * Safe to import from client components, server components, and API routes.
 *
 * Usage:
 *   import { clientEnv } from '@/lib/env/client';
 *   const { NEXT_PUBLIC_SOLANA_NETWORK } = clientEnv;
 */

import { z } from 'zod';

// base58 address: 32-44 chars, Bitcoin alphabet
const base58Re = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

const clientSchema = z
  .object({
    NEXT_PUBLIC_SOLANA_NETWORK: z.enum(['devnet', 'mainnet-beta']).default('devnet'),

    NEXT_PUBLIC_SOLANA_RPC_URL: z.string().url().optional(),

    NEXT_PUBLIC_PLATFORM_FEE_WALLET: z
      .string()
      .regex(base58Re, 'NEXT_PUBLIC_PLATFORM_FEE_WALLET must be a valid base58 Solana address')
      .optional(),
  })
  .superRefine((data, ctx) => {
    if (data.NEXT_PUBLIC_SOLANA_NETWORK === 'mainnet-beta' && !data.NEXT_PUBLIC_SOLANA_RPC_URL) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['NEXT_PUBLIC_SOLANA_RPC_URL'],
        message:
          'NEXT_PUBLIC_SOLANA_RPC_URL is required when NEXT_PUBLIC_SOLANA_NETWORK=mainnet-beta. ' +
          'Set it to a Helius, Alchemy, or QuickNode endpoint.',
      });
    }
  });

function parseClientEnv() {
  const result = clientSchema.safeParse({
    NEXT_PUBLIC_SOLANA_NETWORK: process.env.NEXT_PUBLIC_SOLANA_NETWORK,
    NEXT_PUBLIC_SOLANA_RPC_URL: process.env.NEXT_PUBLIC_SOLANA_RPC_URL,
    NEXT_PUBLIC_PLATFORM_FEE_WALLET: process.env.NEXT_PUBLIC_PLATFORM_FEE_WALLET,
  });

  if (!result.success) {
    const formatted = result.error.issues
      .map((i) => `  ${i.path.join('.')}: ${i.message}`)
      .join('\n');
    throw new Error(`Client environment misconfiguration:\n${formatted}`);
  }

  return result.data;
}

export const clientEnv = parseClientEnv();

/** True when the app is configured for mainnet-beta. */
export const IS_MAINNET = clientEnv.NEXT_PUBLIC_SOLANA_NETWORK === 'mainnet-beta';

/** Resolved RPC endpoint for the active network. */
export function getClientRpcEndpoint(): string {
  if (clientEnv.NEXT_PUBLIC_SOLANA_RPC_URL) {
    return clientEnv.NEXT_PUBLIC_SOLANA_RPC_URL;
  }
  // devnet default (mainnet without URL throws at parse time)
  return 'https://api.devnet.solana.com';
}

// ─── Deprecated aliases with console.warn ─────────────────────────────────────
// These read the new variables behind the scenes.
// Remove after all call sites migrated (tracked: Prompt 02 → Prompt 03).

/** @deprecated Use clientEnv.NEXT_PUBLIC_SOLANA_RPC_URL instead */
export function getDeprecatedRpcUrl(): string | undefined {
  if (typeof process.env.NEXT_PUBLIC_RPC_URL !== 'undefined') {
    console.warn(
      '[env] NEXT_PUBLIC_RPC_URL is deprecated. Use NEXT_PUBLIC_SOLANA_RPC_URL instead.',
    );
    return process.env.NEXT_PUBLIC_RPC_URL as string | undefined;
  }
  if (typeof process.env.NEXT_PUBLIC_MAINNET_RPC_URL !== 'undefined') {
    console.warn(
      '[env] NEXT_PUBLIC_MAINNET_RPC_URL is deprecated. Use NEXT_PUBLIC_SOLANA_RPC_URL instead.',
    );
    return process.env.NEXT_PUBLIC_MAINNET_RPC_URL as string | undefined;
  }
  return undefined;
}

/** @deprecated Use clientEnv.NEXT_PUBLIC_SOLANA_NETWORK instead */
export function getDeprecatedNetwork(): string {
  if (typeof process.env.NEXT_PUBLIC_NETWORK !== 'undefined') {
    console.warn(
      '[env] NEXT_PUBLIC_NETWORK is deprecated. Use NEXT_PUBLIC_SOLANA_NETWORK instead.',
    );
    return process.env.NEXT_PUBLIC_NETWORK as string;
  }
  return clientEnv.NEXT_PUBLIC_SOLANA_NETWORK;
}
