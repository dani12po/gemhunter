/**
 * Chain-qualified identifiers for GEM HUNTER.
 *
 * A token address alone is not unique across chains. Every entity that
 * crosses a chain boundary must carry a ChainQualifiedAddress.
 *
 * ADDITIVE: These types are new and complement (not replace) AssetId in
 * src/lib/chain/types.ts. The existing AssetId uses ChainId (a branded string);
 * ChainQualifiedAddress uses explicit namespace + chainId fields for external
 * APIs and UI display.
 */

/** Namespace identifying the chain family. */
export type ChainNamespace = 'solana' | 'evm' | 'sui' | 'ton' | 'unknown';

/**
 * A fully-qualified address scoped to a specific chain instance.
 * Addresses are normalized: lowercase for EVM, as-is for Solana/Sui/TON.
 */
export interface ChainQualifiedAddress {
  namespace: ChainNamespace;
  /** Chain instance identifier, e.g. 'mainnet-beta', '1' (ETH mainnet), '56' (BSC). */
  chainId: string;
  /** Normalized address. EVM: lowercase hex with 0x prefix. Solana: base58 as-is. */
  address: string;
}

// ---------------------------------------------------------------------------
// Factory
// ---------------------------------------------------------------------------

/**
 * Create a ChainQualifiedAddress, normalizing the address per namespace rules.
 * - EVM: lowercased.
 * - All others: as-is.
 */
export function toChainQualifiedAddress(
  namespace: ChainNamespace,
  chainId: string,
  address: string,
): ChainQualifiedAddress {
  const normalizedAddress = namespace === 'evm' ? address.toLowerCase() : address;
  return { namespace, chainId, address: normalizedAddress };
}

// ---------------------------------------------------------------------------
// Serialization
// ---------------------------------------------------------------------------

/**
 * Serialize a ChainQualifiedAddress to a canonical string key.
 * Format: '<namespace>:<chainId>:<address>'
 * Example: 'solana:mainnet-beta:EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v'
 *          'evm:1:0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48'
 */
export function formatAssetId(cqa: ChainQualifiedAddress): string {
  return `${cqa.namespace}:${cqa.chainId}:${cqa.address}`;
}

/**
 * Parse a canonical asset id string back into a ChainQualifiedAddress.
 * Returns null if the string is not in the expected format.
 */
export function parseAssetId(assetId: string): ChainQualifiedAddress | null {
  const parts = assetId.split(':');
  if (parts.length < 3) return null;
  // The address portion may itself contain colons for some future namespaces.
  const [namespace, chainId, ...addressParts] = parts;
  const address = addressParts.join(':');
  if (!namespace || !chainId || !address) return null;
  return {
    namespace: namespace as ChainNamespace,
    chainId,
    address,
  };
}
