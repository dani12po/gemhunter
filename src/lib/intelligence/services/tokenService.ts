/**
 * Shared token service — called by Web routes, API routes, AND MCP handlers.
 *
 * This is the single implementation point for token data fetching.
 * Never duplicate this logic in individual route handlers.
 *
 * All returned data includes provenance. Callers must surface provenance
 * to users rather than presenting data as unconditionally fresh.
 */

import { getSolanaAdapter } from '../../chain/solana';
import { assetId, CHAIN_IDS } from '../../chain/types';
import type { ProviderResult } from '../../domain/provenance';
import { makeProvenance } from '../../domain/provenance';
import type { TokenMetadata, MarketSnapshot, RiskReport } from '../../chain/types';

/** Solana address: 32–44 base58 characters. */
const SOLANA_ADDRESS_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

function isSolanaAddress(address: string): boolean {
  return SOLANA_ADDRESS_RE.test(address);
}

// ---------------------------------------------------------------------------
// Token details
// ---------------------------------------------------------------------------

export interface TokenDetailsResult {
  metadata: TokenMetadata;
  market: MarketSnapshot;
}

/**
 * Fetch token metadata and market data for a Solana mint address.
 * Returns a ProviderResult — callers should check `status` before using `data`.
 */
export async function getTokenDetails(
  address: string,
): Promise<ProviderResult<TokenDetailsResult>> {
  if (!isSolanaAddress(address)) {
    return {
      data: null,
      provenance: [],
      warnings: [],
      missingFields: ['address'],
      status: 'error',
    };
  }

  const adapter = getSolanaAdapter('mainnet-beta');
  const asset = assetId(CHAIN_IDS.SOLANA_MAINNET, address);
  const fetchedAt = Date.now();

  try {
    const [metadata, market] = await Promise.all([
      adapter.getTokenMetadata(asset),
      adapter.getMarketData(asset),
    ]);

    const provenance = makeProvenance({
      providerId: 'dexscreener',
      sourceName: 'DexScreener API',
      fetchedAt,
      staleAfterMs: 60_000,
      confidence: 'medium',
      licenseClass: 'public',
    });

    return {
      data: { metadata, market },
      provenance: [provenance],
      warnings: [],
      missingFields: [],
      status: 'ok',
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'getTokenDetails failed';
    return {
      data: null,
      provenance: [],
      warnings: [message],
      missingFields: ['metadata', 'market'],
      status: 'error',
    };
  }
}

// ---------------------------------------------------------------------------
// Token risk report
// ---------------------------------------------------------------------------

/**
 * Fetch the on-chain risk report for a Solana mint address.
 * Returns a ProviderResult — callers should check `status` before using `data`.
 */
export async function getTokenRiskReport(address: string): Promise<ProviderResult<RiskReport>> {
  if (!isSolanaAddress(address)) {
    return {
      data: null,
      provenance: [],
      warnings: [],
      missingFields: ['address'],
      status: 'error',
    };
  }

  const adapter = getSolanaAdapter('mainnet-beta');
  const asset = assetId(CHAIN_IDS.SOLANA_MAINNET, address);
  const fetchedAt = Date.now();

  try {
    const report = await adapter.getRiskData(asset);

    const provenance = makeProvenance({
      providerId: 'solana-rpc',
      sourceName: 'Solana RPC',
      fetchedAt,
      staleAfterMs: 300_000,
      confidence: 'high',
      licenseClass: 'public',
    });

    return {
      data: report,
      provenance: [provenance],
      warnings:
        report.missingData && report.missingData.length > 0
          ? [`Missing data fields: ${report.missingData.join(', ')}`]
          : [],
      missingFields: report.missingData ?? [],
      status: report.missingData && report.missingData.length > 0 ? 'partial' : 'ok',
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'getRiskReport failed';
    return {
      data: null,
      provenance: [],
      warnings: [message],
      missingFields: ['findings', 'overallSeverity'],
      status: 'error',
    };
  }
}
