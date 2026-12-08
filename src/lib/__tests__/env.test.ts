/**
 * Env validation tests (Prompt 02, T3).
 * Covers: mainnet-beta without NEXT_PUBLIC_SOLANA_RPC_URL must fail loudly;
 * devnet defaults are safe; platform fee wallet must be base58.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const CLIENT_ENV_KEYS = [
  'NEXT_PUBLIC_SOLANA_NETWORK',
  'NEXT_PUBLIC_SOLANA_RPC_URL',
  'NEXT_PUBLIC_PLATFORM_FEE_WALLET',
] as const;

async function importClientEnv() {
  vi.resetModules();
  return await import('../env/client');
}

describe('client env validation', () => {
  const original: Record<string, string | undefined> = {};

  beforeEach(() => {
    for (const key of CLIENT_ENV_KEYS) original[key] = process.env[key];
  });

  afterEach(() => {
    for (const key of CLIENT_ENV_KEYS) {
      if (original[key] === undefined) delete process.env[key];
      else process.env[key] = original[key];
    }
  });

  it('defaults to devnet when no network is set', async () => {
    delete process.env.NEXT_PUBLIC_SOLANA_NETWORK;
    delete process.env.NEXT_PUBLIC_SOLANA_RPC_URL;
    const { clientEnv, IS_MAINNET } = await importClientEnv();
    expect(clientEnv.NEXT_PUBLIC_SOLANA_NETWORK).toBe('devnet');
    expect(IS_MAINNET).toBe(false);
  });

  it('throws a clear error for mainnet-beta without an RPC URL', async () => {
    process.env.NEXT_PUBLIC_SOLANA_NETWORK = 'mainnet-beta';
    delete process.env.NEXT_PUBLIC_SOLANA_RPC_URL;
    await expect(importClientEnv()).rejects.toThrow(
      /NEXT_PUBLIC_SOLANA_RPC_URL is required/,
    );
  });

  it('accepts mainnet-beta with a valid RPC URL', async () => {
    process.env.NEXT_PUBLIC_SOLANA_NETWORK = 'mainnet-beta';
    process.env.NEXT_PUBLIC_SOLANA_RPC_URL = 'https://mainnet.helius-rpc.com/?api-key=k';
    const { IS_MAINNET, getClientRpcEndpoint } = await importClientEnv();
    expect(IS_MAINNET).toBe(true);
    expect(getClientRpcEndpoint()).toContain('helius');
  });

  it('rejects an invalid base58 platform fee wallet', async () => {
    process.env.NEXT_PUBLIC_SOLANA_NETWORK = 'devnet';
    delete process.env.NEXT_PUBLIC_SOLANA_RPC_URL;
    process.env.NEXT_PUBLIC_PLATFORM_FEE_WALLET = 'not-a-base58-address!!';
    await expect(importClientEnv()).rejects.toThrow(/NEXT_PUBLIC_PLATFORM_FEE_WALLET/);
  });
});
