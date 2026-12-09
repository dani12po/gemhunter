import { Connection, PublicKey, VersionedTransaction } from '@solana/web3.js';
import { TOKEN_PROGRAM_ID, getMint } from '@solana/spl-token';
import type { IChainAdapter } from '../adapter';
import { ChainAdapterError, CircuitOpenError, CapabilityNotSupportedError } from '../adapter';
import type {
  ChainId,
  AssetId,
  TokenMetadata,
  PairInfo,
  MarketSnapshot,
  WalletActivity,
  RiskReport,
  SwapQuote,
  TransactionPreview,
  CapabilityMap,
  RiskFinding,
  RiskSeverity,
} from '../types';
import { CHAIN_IDS, assetId } from '../types';

// ---------------------------------------------------------------------------
// Circuit breaker state
// ---------------------------------------------------------------------------

interface CircuitState {
  failures: number;
  openAt: number | null;
}

const CIRCUIT_THRESHOLD = 5;
const CIRCUIT_RESET_MS = 30_000;

// ---------------------------------------------------------------------------
// Resilient fetch helper
// ---------------------------------------------------------------------------

async function fetchWithResilience(
  url: string,
  state: CircuitState,
  timeoutMs = 10_000,
  externalSignal?: AbortSignal,
): Promise<Response> {
  // Circuit breaker check
  if (state.openAt !== null) {
    if (Date.now() - state.openAt < CIRCUIT_RESET_MS) {
      throw new CircuitOpenError(`Circuit open for ${url}`);
    }
    // half-open: allow one attempt through
    state.openAt = null;
  }

  const MAX_RETRIES = 2;
  let lastErr: unknown;

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    if (externalSignal?.aborted) {
      throw new ChainAdapterError('Aborted by caller');
    }

    const ac = new AbortController();
    const timer = setTimeout(() => ac.abort(), timeoutMs);

    // If external signal aborts, also abort our controller
    const onAbort = () => ac.abort();
    externalSignal?.addEventListener('abort', onAbort);

    try {
      const res = await fetch(url, { signal: ac.signal });

      if (res.status === 429) {
        // Rate limited — exponential backoff before retry
        const wait = Math.pow(2, attempt) * 500;
        await delay(wait);
        lastErr = new ChainAdapterError(`429 rate-limited: ${url}`);
        continue;
      }

      if (res.status >= 500) {
        state.failures++;
        if (state.failures >= CIRCUIT_THRESHOLD) {
          state.openAt = Date.now();
        }
        const wait = 1_000;
        await delay(wait);
        lastErr = new ChainAdapterError(`HTTP ${res.status} from ${url}`);
        continue;
      }

      // Success — reset failure counter
      state.failures = 0;
      return res;
    } catch (err: unknown) {
      state.failures++;
      if (state.failures >= CIRCUIT_THRESHOLD) {
        state.openAt = Date.now();
      }
      lastErr = err;
      if (attempt < MAX_RETRIES) {
        await delay(1_000);
      }
    } finally {
      clearTimeout(timer);
      externalSignal?.removeEventListener('abort', onAbort);
    }
  }

  throw new ChainAdapterError(`fetchWithResilience failed after retries: ${url}`, lastErr);
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// ---------------------------------------------------------------------------
// Module-level circuit breaker states and caches
// ---------------------------------------------------------------------------

const _dexState: CircuitState = { failures: 0, openAt: null };
const _jupState: CircuitState = { failures: 0, openAt: null };

interface PairsCache {
  data: PairInfo[];
  ts: number;
}
let _pairsCache: PairsCache | null = null;
const PAIRS_CACHE_TTL = 60_000;

interface MetadataCache {
  data: TokenMetadata;
  expiry: number;
}
const _metadataCache = new Map<string, MetadataCache>();
const METADATA_CACHE_TTL = 300_000;

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function severityRank(s: RiskSeverity): number {
  switch (s) {
    case 'critical':
      return 4;
    case 'high':
      return 3;
    case 'medium':
      return 2;
    case 'low':
      return 1;
    default:
      return 0;
  }
}

function highestSeverity(findings: RiskFinding[]): RiskSeverity {
  if (findings.length === 0) return 'info';
  return findings.reduce<RiskFinding>(
    (best, f) => (severityRank(f.severity) > severityRank(best.severity) ? f : best),
    findings[0],
  ).severity;
}

// ---------------------------------------------------------------------------
// SolanaAdapter
// ---------------------------------------------------------------------------

/**
 * Full implementation of IChainAdapter for Solana mainnet-beta and devnet.
 * Uses DexScreener for market data/discovery, Jupiter for swap quotes,
 * and Solana RPC for on-chain data.
 */
export class SolanaAdapter implements IChainAdapter {
  readonly chainId: ChainId;
  readonly label: string;
  private readonly _connection: Connection;

  constructor(network: 'mainnet-beta' | 'devnet' = 'devnet') {
    this.chainId = network === 'mainnet-beta' ? CHAIN_IDS.SOLANA_MAINNET : CHAIN_IDS.SOLANA_DEVNET;
    this.label = `Solana ${network}`;
    const endpoint =
      network === 'mainnet-beta'
        ? 'https://api.mainnet-beta.solana.com'
        : 'https://api.devnet.solana.com';
    this._connection = new Connection(endpoint, 'confirmed');
  }

  getCapabilities(): CapabilityMap {
    return {
      getNativeBalance: true,
      getTokenBalances: true,
      getTokenMetadata: true,
      discoverPairs: true,
      getMarketData: true,
      getTransaction: true,
      simulateTransaction: true,
      buildSwap: true,
      getRiskData: true,
    };
  }

  // -------------------------------------------------------------------------
  // getNativeBalance
  // -------------------------------------------------------------------------

  async getNativeBalance(wallet: string): Promise<string> {
    try {
      const bal = await this._connection.getBalance(new PublicKey(wallet));
      return bal.toString();
    } catch (e) {
      throw new ChainAdapterError(`getNativeBalance failed for ${wallet}`, e);
    }
  }

  // -------------------------------------------------------------------------
  // getTokenBalances
  // -------------------------------------------------------------------------

  async getTokenBalances(
    wallet: string,
  ): Promise<Array<{ asset: AssetId; amountRaw: string; decimals: number }>> {
    try {
      const result = await this._connection.getParsedTokenAccountsByOwner(new PublicKey(wallet), {
        programId: TOKEN_PROGRAM_ID,
      });

      return result.value.map(({ account }) => {
        const info = (account.data as any).parsed.info;
        const mint: string = info.mint;
        const amountRaw: string = info.tokenAmount.amount;
        const decimals: number = info.tokenAmount.decimals;
        return {
          asset: assetId(this.chainId, mint),
          amountRaw,
          decimals,
        };
      });
    } catch (e) {
      throw new ChainAdapterError(`getTokenBalances failed for ${wallet}`, e);
    }
  }

  // -------------------------------------------------------------------------
  // getTokenMetadata
  // -------------------------------------------------------------------------

  async getTokenMetadata(asset: AssetId): Promise<TokenMetadata> {
    const cacheKey = `${asset.chain}:${asset.address}`;
    const cached = _metadataCache.get(cacheKey);
    if (cached && Date.now() < cached.expiry) {
      return cached.data;
    }

    try {
      const url = `https://api.dexscreener.com/tokens/v1/solana/${encodeURIComponent(asset.address)}`;
      const res = await fetchWithResilience(url, _dexState);
      const json = (await res.json()) as any;

      const pairs: any[] = Array.isArray(json) ? json : (json.pairs ?? []);
      const pair = pairs[0];
      const baseToken = pair?.baseToken ?? {};

      const symbol: string = baseToken.symbol ?? asset.address.slice(0, 6);
      const name: string = baseToken.name ?? 'Unknown';
      const logoURI: string | undefined = pair?.info?.imageUrl;

      // Try to get decimals from on-chain if not provided
      let decimals = 9; // Solana default
      try {
        const mintInfo = await getMint(this._connection, new PublicKey(asset.address));
        decimals = mintInfo.decimals;
      } catch {
        // Keep default
      }

      const metadata: TokenMetadata = {
        asset,
        symbol,
        name,
        decimals,
        logoURI,
        source: 'dexscreener',
        fetchedAt: Date.now(),
      };

      _metadataCache.set(cacheKey, { data: metadata, expiry: Date.now() + METADATA_CACHE_TTL });
      return metadata;
    } catch (e) {
      if (e instanceof ChainAdapterError) throw e;
      throw new ChainAdapterError(`getTokenMetadata failed for ${asset.address}`, e);
    }
  }

  // -------------------------------------------------------------------------
  // discoverPairs
  // -------------------------------------------------------------------------

  async discoverPairs(options?: { minLiquidityUsd?: number; limit?: number }): Promise<PairInfo[]> {
    // Return cache if still fresh
    if (_pairsCache && Date.now() - _pairsCache.ts < PAIRS_CACHE_TTL) {
      return _applyFilters(_pairsCache.data, options);
    }

    try {
      const ac = new AbortController();
      const timer = setTimeout(() => ac.abort(), 15_000);

      let profiles: any[];
      try {
        const res = await fetchWithResilience(
          'https://api.dexscreener.com/token-profiles/latest/v1',
          _dexState,
          15_000,
          ac.signal,
        );
        profiles = (await res.json()) as any[];
      } finally {
        clearTimeout(timer);
      }

      if (!Array.isArray(profiles)) profiles = [];

      const solanaProfiles = profiles.filter((p: any) => p.chainId === 'solana');

      const pairs: PairInfo[] = solanaProfiles.map((item: any) => {
        const tokenAddress: string = item.tokenAddress ?? item.address ?? '';
        const pairAddress: string = item.pairAddress ?? tokenAddress;
        const baseAsset = assetId(this.chainId, tokenAddress);
        const quoteAsset = assetId(this.chainId, 'So11111111111111111111111111111111111111112');

        return {
          chain: this.chainId,
          pairAddress,
          dex: 'dexscreener',
          baseAsset,
          quoteAsset,
          reserveBase: { asset: baseAsset, amountRaw: '0', decimals: 9 },
          reserveQuote: { asset: quoteAsset, amountRaw: '0', decimals: 9 },
        } satisfies PairInfo;
      });

      _pairsCache = { data: pairs, ts: Date.now() };
      return _applyFilters(pairs, options);
    } catch (e) {
      if (e instanceof ChainAdapterError) throw e;
      throw new ChainAdapterError('discoverPairs failed', e);
    }
  }

  // -------------------------------------------------------------------------
  // getMarketData
  // -------------------------------------------------------------------------

  async getMarketData(asset: AssetId): Promise<MarketSnapshot> {
    try {
      const url = `https://api.dexscreener.com/latest/dex/tokens/${encodeURIComponent(asset.address)}`;
      const res = await fetchWithResilience(url, _dexState);
      const json = (await res.json()) as any;

      const pairs: any[] = json.pairs ?? [];
      if (pairs.length === 0) {
        throw new ChainAdapterError(`No market data found for asset ${asset.address}`);
      }

      // Pick pair with highest 24h volume
      const pair = pairs.reduce(
        (best: any, p: any) => ((p.volume?.h24 ?? 0) > (best.volume?.h24 ?? 0) ? p : best),
        pairs[0],
      );

      return {
        asset,
        priceUsd: pair.priceUsd ?? '0',
        liquidityUsd: String(pair.liquidity?.usd ?? 0),
        volume24hUsd: String(pair.volume?.h24 ?? 0),
        marketCapUsd: pair.marketCap != null ? String(pair.marketCap) : undefined,
        fdvUsd: pair.fdv != null ? String(pair.fdv) : undefined,
        priceChange24h: pair.priceChange?.h24 ?? 0,
        source: 'dexscreener',
        timestamp: Date.now(),
        maxStaleMs: 60_000,
      };
    } catch (e) {
      if (e instanceof ChainAdapterError) throw e;
      throw new ChainAdapterError(`getMarketData failed for ${asset.address}`, e);
    }
  }

  // -------------------------------------------------------------------------
  // getTransaction
  // -------------------------------------------------------------------------

  async getTransaction(signature: string): Promise<WalletActivity | null> {
    try {
      const tx = await this._connection.getParsedTransaction(signature, {
        commitment: 'confirmed',
        maxSupportedTransactionVersion: 0,
      });

      if (!tx) return null;

      const accountKeys: any[] = (tx.transaction.message as any).accountKeys ?? [];
      const wallet: string = accountKeys[0]?.pubkey?.toString() ?? '';

      // Determine type
      const instructions: any[] = (tx.transaction.message as any).instructions ?? [];
      let type: WalletActivity['type'] = 'other';
      for (const ix of instructions) {
        if (ix.programId === 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA') {
          if (ix.parsed?.type === 'transfer' || ix.parsed?.type === 'transferChecked') {
            type = 'transfer';
          }
        }
      }

      // Build asset deltas from token balance changes
      const pre: any[] = tx.meta?.preTokenBalances ?? [];
      const post: any[] = tx.meta?.postTokenBalances ?? [];

      const deltaMap = new Map<string, { delta: bigint; decimals: number }>();

      for (const b of pre) {
        const key = `${b.accountIndex}:${b.mint}`;
        const prev = deltaMap.get(key) ?? { delta: 0n, decimals: b.uiTokenAmount.decimals };
        prev.delta -= BigInt(b.uiTokenAmount.amount);
        prev.decimals = b.uiTokenAmount.decimals;
        deltaMap.set(key, prev);
      }
      for (const b of post) {
        const key = `${b.accountIndex}:${b.mint}`;
        const prev = deltaMap.get(key) ?? { delta: 0n, decimals: b.uiTokenAmount.decimals };
        prev.delta += BigInt(b.uiTokenAmount.amount);
        prev.decimals = b.uiTokenAmount.decimals;
        deltaMap.set(key, prev);
      }

      const assets: WalletActivity['assets'] = [];
      for (const [key, { delta, decimals }] of deltaMap) {
        if (delta === 0n) continue;
        const mint = key.split(':')[1];
        assets.push({
          asset: assetId(this.chainId, mint),
          amountRaw: (delta < 0n ? -delta : delta).toString(),
          decimals,
          direction: delta > 0n ? 'in' : 'out',
        });
      }

      return {
        chain: this.chainId,
        wallet,
        txSignature: signature,
        timestamp: (tx.blockTime ?? 0) * 1000,
        type,
        assets,
      };
    } catch (e) {
      if (e instanceof ChainAdapterError) throw e;
      throw new ChainAdapterError(`getTransaction failed for ${signature}`, e);
    }
  }

  // -------------------------------------------------------------------------
  // simulateTransaction
  // -------------------------------------------------------------------------

  async simulateTransaction(txBase64: string): Promise<TransactionPreview> {
    try {
      const bytes = Buffer.from(txBase64, 'base64');
      const tx = VersionedTransaction.deserialize(new Uint8Array(bytes));
      const result = await this._connection.simulateTransaction(tx, { commitment: 'confirmed' });

      return {
        chain: this.chainId,
        estimatedFee: '5000',
        actions: ['Simulated transaction'],
        warnings: result.value.err ? [JSON.stringify(result.value.err)] : [],
      };
    } catch (e) {
      if (e instanceof ChainAdapterError) throw e;
      throw new ChainAdapterError(`simulateTransaction failed`, e);
    }
  }

  // -------------------------------------------------------------------------
  // buildSwap
  // -------------------------------------------------------------------------

  /**
   * Builds a Jupiter swap quote. NEVER calls the /swap endpoint.
   * @remarks txBase64 is always an empty string — callers must call Jupiter /swap themselves with user wallet signing.
   */
  async buildSwap(params: {
    inputAsset: AssetId;
    outputAsset: AssetId;
    inputAmountRaw: string;
    slippageBps: number;
    walletAddress: string;
  }): Promise<{ quote: SwapQuote; txBase64: string }> {
    // Validate slippage
    if (params.slippageBps < 0 || params.slippageBps > 5000) {
      throw new ChainAdapterError('slippageBps exceeds maximum 5000');
    }

    // Validate amount
    if (!/^\d+$/.test(params.inputAmountRaw) || BigInt(params.inputAmountRaw) <= 0n) {
      throw new ChainAdapterError('inputAmountRaw must be a positive integer string');
    }

    try {
      const url = `https://quote-api.jup.ag/v6/quote?inputMint=${encodeURIComponent(params.inputAsset.address)}&outputMint=${encodeURIComponent(params.outputAsset.address)}&amount=${params.inputAmountRaw}&slippageBps=${params.slippageBps}`;
      const res = await fetchWithResilience(url, _jupState);
      const jup = (await res.json()) as any;

      const priceImpactBps = Math.round(parseFloat(jup.priceImpactPct ?? '0') * 100);
      if (priceImpactBps > 1500) {
        throw new ChainAdapterError('Price impact too high');
      }

      const routePlan: any[] = jup.routePlan ?? [];
      const steps = routePlan.map((leg: any, i: number) => ({
        dex: leg.swapInfo?.label ?? 'unknown',
        inputAsset:
          i === 0 ? params.inputAsset : assetId(this.chainId, leg.swapInfo?.inputMint ?? ''),
        outputAsset: assetId(this.chainId, leg.swapInfo?.outputMint ?? ''),
        portion: routePlan.length > 0 ? 1 / routePlan.length : 1,
      }));

      const quote: SwapQuote = {
        chain: this.chainId,
        inputAsset: params.inputAsset,
        outputAsset: params.outputAsset,
        inputAmountRaw: jup.inAmount ?? params.inputAmountRaw,
        outputAmountRaw: jup.outAmount ?? '0',
        minOutputRaw: jup.otherAmountThreshold ?? '0',
        slippageBps: params.slippageBps,
        priceImpactBps,
        platformFeeBps: 0,
        route: { steps },
        provider: 'jupiter',
        validUntil: Date.now() + 30_000,
      };

      return { quote, txBase64: '' };
    } catch (e) {
      if (e instanceof ChainAdapterError) throw e;
      throw new ChainAdapterError('buildSwap failed', e);
    }
  }

  // -------------------------------------------------------------------------
  // getRiskData
  // -------------------------------------------------------------------------

  async getRiskData(asset: AssetId): Promise<RiskReport> {
    try {
      const mintInfo = await getMint(this._connection, new PublicKey(asset.address));
      const findings: RiskFinding[] = [];
      const now = Date.now();

      // Mint authority check
      if (mintInfo.mintAuthority !== null) {
        findings.push({
          id: 'MINT_AUTHORITY_ACTIVE',
          severity: 'high',
          category: 'contract',
          title: 'Mint authority active',
          description: 'Token supply can be increased at any time by the mint authority holder.',
          evidence: { mintAuthority: mintInfo.mintAuthority.toString() },
          confidence: 1,
          observedAt: now,
        });
      }

      // Freeze authority check
      if (mintInfo.freezeAuthority !== null) {
        findings.push({
          id: 'FREEZE_AUTHORITY_ACTIVE',
          severity: 'medium',
          category: 'contract',
          title: 'Freeze authority active',
          description: 'Token accounts can be frozen by the freeze authority holder.',
          evidence: { freezeAuthority: mintInfo.freezeAuthority.toString() },
          confidence: 1,
          observedAt: now,
        });
      }

      // Top-10 holder concentration
      try {
        const largest = await this._connection.getTokenLargestAccounts(
          new PublicKey(asset.address),
        );
        const supply = mintInfo.supply;
        if (supply > 0n) {
          const top10Sum = largest.value
            .slice(0, 10)
            .reduce((sum, acc) => sum + BigInt(acc.amount), 0n);
          // Integer division — precision note documented in riskAnalyzer.ts
          const top10Pct = Number((top10Sum * 100n) / supply);

          if (top10Pct > 80) {
            findings.push({
              id: 'TOP10_CONCENTRATION_CRITICAL',
              severity: 'high',
              category: 'holder',
              title: 'High top-10 holder concentration',
              description: `Top 10 wallets hold approximately ${top10Pct}% of supply (integer division; small percentages may undercount).`,
              evidence: { top10HolderPercent: top10Pct },
              confidence: 0.9,
              observedAt: now,
            });
          } else if (top10Pct > 50) {
            findings.push({
              id: 'TOP10_CONCENTRATION_MEDIUM',
              severity: 'medium',
              category: 'holder',
              title: 'Elevated top-10 holder concentration',
              description: `Top 10 wallets hold approximately ${top10Pct}% of supply.`,
              evidence: { top10HolderPercent: top10Pct },
              confidence: 0.9,
              observedAt: now,
            });
          }
        }
      } catch {
        // Non-fatal — concentration data unavailable
      }

      return {
        asset,
        findings,
        overallSeverity: highestSeverity(findings),
        generatedAt: now,
        sources: ['solana-rpc'],
      };
    } catch (e) {
      if (e instanceof ChainAdapterError) throw e;
      throw new ChainAdapterError(`getRiskData failed for ${asset.address}`, e);
    }
  }
}

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

function _applyFilters(
  pairs: PairInfo[],
  options?: { minLiquidityUsd?: number; limit?: number },
): PairInfo[] {
  let result = pairs;
  if (options?.minLiquidityUsd != null) {
    // Can't filter by liquidity without market data; skip — profiles don't expose USD liquidity
  }
  if (options?.limit != null) {
    result = result.slice(0, options.limit);
  }
  return result;
}

// Keep CapabilityNotSupportedError available for callers that import from this module.
export { CapabilityNotSupportedError, ChainAdapterError, CircuitOpenError };

/** Singleton instances — created lazily. */
let _mainnet: SolanaAdapter | null = null;
let _devnet: SolanaAdapter | null = null;

export function getSolanaAdapter(network: 'mainnet-beta' | 'devnet' = 'devnet'): SolanaAdapter {
  if (network === 'mainnet-beta') {
    if (!_mainnet) _mainnet = new SolanaAdapter('mainnet-beta');
    return _mainnet;
  }
  if (!_devnet) _devnet = new SolanaAdapter('devnet');
  return _devnet;
}

/**
 * Clears module-level caches — for use in tests only.
 * @internal
 */
export function __resetCachesForTest(): void {
  _pairsCache = null;
  _metadataCache.clear();
  _dexState.failures = 0;
  _dexState.openAt = null;
  _jupState.failures = 0;
  _jupState.openAt = null;
}
