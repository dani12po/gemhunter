/**
 * Shared wallet service — called by Web routes, API routes, AND MCP handlers.
 *
 * Validates that the address is a Solana address before fetching.
 * EVM and other chain addresses return an error result — not an exception —
 * so callers can surface a clear 'chain not supported' message.
 */

import { getSolanaAdapter } from '../../chain/solana';
import type { ProviderResult } from '../../domain/provenance';
import { makeProvenance } from '../../domain/provenance';
import type { AssetId } from '../../chain/types';

/** Solana address: 32–44 base58 characters. */
const SOLANA_ADDRESS_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

/** EVM address: 0x followed by 40 hex chars. */
const EVM_ADDRESS_RE = /^0x[0-9a-fA-F]{40}$/;

export interface WalletBalances {
  nativeBalance: string;
  tokens: Array<{
    asset: AssetId;
    amountRaw: string;
    decimals: number;
  }>;
}

/**
 * Get native and token balances for a wallet address.
 * Only Solana addresses are supported. EVM addresses return status='error'
 * with an informative warning rather than throwing.
 */
export async function getWalletBalances(
  walletAddress: string,
): Promise<ProviderResult<WalletBalances>> {
  // Reject EVM addresses with a clear unsupported message
  if (EVM_ADDRESS_RE.test(walletAddress)) {
    return {
      data: null,
      provenance: [],
      warnings: ['EVM wallet balances are not yet supported. Solana addresses only.'],
      missingFields: ['nativeBalance', 'tokens'],
      status: 'error',
    };
  }

  // Validate Solana address
  if (!SOLANA_ADDRESS_RE.test(walletAddress)) {
    return {
      data: null,
      provenance: [],
      warnings: ['Invalid wallet address. Expected a Solana base58 address (32–44 characters).'],
      missingFields: ['nativeBalance', 'tokens'],
      status: 'error',
    };
  }

  const adapter = getSolanaAdapter('mainnet-beta');
  const fetchedAt = Date.now();

  try {
    const [nativeBalance, tokens] = await Promise.all([
      adapter.getNativeBalance(walletAddress),
      adapter.getTokenBalances(walletAddress),
    ]);

    const provenance = makeProvenance({
      providerId: 'solana-rpc',
      sourceName: 'Solana RPC',
      fetchedAt,
      staleAfterMs: 30_000,
      confidence: 'high',
      licenseClass: 'public',
    });

    return {
      data: { nativeBalance, tokens },
      provenance: [provenance],
      warnings: [],
      missingFields: [],
      status: 'ok',
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'getWalletBalances failed';
    return {
      data: null,
      provenance: [],
      warnings: [message],
      missingFields: ['nativeBalance', 'tokens'],
      status: 'error',
    };
  }
}
