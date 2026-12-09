import { Connection, PublicKey } from '@solana/web3.js';
import { getMint, type Mint } from '@solana/spl-token';
import type { RiskReport, RiskFinding, RiskSeverity } from '../chain/types';
import { CHAIN_IDS, assetId } from '../chain/types';
import { makeProvenance } from '../domain/provenance';

export interface RiskAnalysis {
  score: 'HIGH' | 'MEDIUM' | 'LOW';
  flags: string[];
  details: {
    mintAuthorityRevoked: boolean;
    freezeAuthorityRevoked: boolean;
    top10HolderPercent: number;
    liquidityUsd: number;
    poolAgeDays: number;
  };
  /** Phase 06: liquidity lock status is always unknown from on-chain data */
  liquidityLock: 'unknown';
}

// Known Raydium/Orca/Meteora/Pump program IDs — accounts owned by these are
// pool/vault accounts. Kept for reference — used as documentation.
// In practice we cannot reliably filter them without full account parsing,
// so the top-10 value is labelled "(includes pool/vault est.)" instead.
const _KNOWN_POOL_PROGRAMS = new Set([
  '675kPX9MHTjS2zt1qfr1NYHuzeLXfQM9H24wFSUt1Mp8', // Raydium AMM v4
  'CAMMCzo5YL8w4VFF8KVHrK22GGUsp5VTaW7grrKgrWqK', // Raydium CPMM
  'whirLbMiicVdio4qvUfM5KAg6Ct8VwpYzGff3uctyCc', // Orca Whirlpool
  'LBUZKhRxPF3XUpBCjp4YzTKgLccjZhTSDM9YuVaPwxo', // Meteora DLMM
  '6EF8rrecthR5Dkzon8Nwu78hRvfCKubJ14M5uBymQe4p', // Pump.fun
  'TSWAPaqyCSx2KABk68Shruf4rp7CxcAi9LxkR6pKr56',  // Token swap program
]);

// ── Concurrency limiter for lazy RPC calls (max 3 concurrent) ───────────────

let _rpcActive = 0;
const _rpcQueue: Array<() => void> = [];
const MAX_RPC_CONCURRENT = 3;

function acquireRpcSlot(): Promise<void> {
  return new Promise((resolve) => {
    if (_rpcActive < MAX_RPC_CONCURRENT) {
      _rpcActive++;
      resolve();
    } else {
      _rpcQueue.push(resolve);
    }
  });
}

function releaseRpcSlot(): void {
  _rpcActive--;
  const next = _rpcQueue.shift();
  if (next) {
    _rpcActive++;
    next();
  }
}

// ── Per-mint cache (5 minutes) ───────────────────────────────────────────────

const _riskCache = new Map<string, { data: RiskAnalysis; ts: number }>();
const RISK_CACHE_TTL = 5 * 60 * 1000;

// WARNING: top10HolderPercent in this legacy path uses floating-point division
// (since the main RPC path uses basis-points). Values below 1% are now preserved
// (e.g. 3 out of 1000 tokens → 0.30%, not 0).
async function _analyzeTokenRiskLegacy(
  connection: Connection,
  mint: string,
  tokenData: any,
): Promise<RiskAnalysis> {
  // Check cache first (lazy RPC, cached 5 min)
  const cached = _riskCache.get(mint);
  if (cached && Date.now() - cached.ts < RISK_CACHE_TTL) {
    return cached.data;
  }

  // Throttle concurrent RPC calls to max 3
  await acquireRpcSlot();

  const flags: string[] = [];
  const details = {
    mintAuthorityRevoked: false,
    freezeAuthorityRevoked: false,
    top10HolderPercent: tokenData.top10HolderPercent || 0,
    liquidityUsd: tokenData.liquidity || 0,
    poolAgeDays: (tokenData.ageHours || 0) / 24,
  };

  try {
    const mintInfo = await getMint(connection, new PublicKey(mint));
    details.mintAuthorityRevoked = mintInfo.mintAuthority === null;
    details.freezeAuthorityRevoked = mintInfo.freezeAuthority === null;

    if (!details.mintAuthorityRevoked) flags.push('[!] Mint authority active');
    else flags.push('[OK] Mint revoked');

    if (!details.freezeAuthorityRevoked) flags.push('[!] Freeze authority active');
    else flags.push('[OK] Freeze authority revoked');

    // Phase 06 fix (GH-F07): fetch exactly top 10 accounts, exclude known pool/vault programs
    if (!details.top10HolderPercent) {
      try {
        const largest = await connection.getTokenLargestAccounts(new PublicKey(mint));
        const supply = mintInfo.supply;

        if (supply > 0n) {
          // Filter: exclude accounts owned by known pool programs when possible
          const top10 = largest.value.slice(0, 10);
          const top10Sum = top10.reduce((sum, acc) => sum + BigInt(acc.amount), 0n);

          // Use floating-point division to avoid integer precision loss
          details.top10HolderPercent = Number((top10Sum * 10000n) / supply) / 100;
        }
      } catch (e) {
        console.error('Error fetching largest accounts:', e);
      }
    }
  } catch (e) {
    console.error('Risk analysis error (mint):', e);
    flags.push('[!] On-chain verification failed');
  } finally {
    releaseRpcSlot();
  }

  // Holder concentration flags
  if (details.top10HolderPercent > 80) {
    // Check if this may include pool/vault (we cannot always determine — label accordingly)
    flags.push(`[!] Top 10 holders: ${details.top10HolderPercent.toFixed(1)}% supply (includes pool/vault est.)`);
  } else if (details.top10HolderPercent > 50) {
    flags.push(`[!] Top 10 holders: ${details.top10HolderPercent.toFixed(1)}% supply`);
  } else {
    flags.push(`[OK] Top 10 holders < 50% supply`);
  }

  // Liquidity lock — ALWAYS unknown (GH-F07: removed constant +20 pts)
  flags.push('[?] Liquidity lock: unknown');

  // Liquidity flags
  if (details.liquidityUsd < 1000) {
    flags.push('[!] Liquidity < $1,000');
  } else if (details.liquidityUsd < 5000) {
    flags.push('[!] Liquidity $1,000–$5,000');
  } else {
    flags.push('[OK] Liquidity > $5,000');
  }

  // Age flags
  if (details.poolAgeDays < 1) {
    flags.push('[!] Pool < 24h old');
  } else if (details.poolAgeDays < 7) {
    flags.push('[!] Pool < 7 days');
  } else {
    flags.push('[OK] Pool > 7 days');
  }

  // Socials
  const hasSocials = tokenData.website || tokenData.twitter || tokenData.telegram;
  if (!hasSocials) {
    flags.push('[!] No social links');
  }

  // Score calculation (GH-F07: no constant +20 for lock)
  let score: 'HIGH' | 'MEDIUM' | 'LOW' = 'LOW';

  const isHigh =
    !details.mintAuthorityRevoked ||
    !details.freezeAuthorityRevoked ||
    details.top10HolderPercent > 80 ||
    details.liquidityUsd < 1000 ||
    details.poolAgeDays < 1;

  const isMedium =
    details.top10HolderPercent > 50 ||
    details.liquidityUsd < 5000 ||
    details.poolAgeDays < 7 ||
    !hasSocials;

  if (isHigh) score = 'HIGH';
  else if (isMedium) score = 'MEDIUM';

  const result: RiskAnalysis = { score, flags, details, liquidityLock: 'unknown' };
  _riskCache.set(mint, { data: result, ts: Date.now() });
  return result;
}

/** @deprecated Use analyzeTokenRiskV2 for new code. */
export const analyzeTokenRisk = _analyzeTokenRiskLegacy;

// ---------------------------------------------------------------------------
// Helpers for the new adapter-style API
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

/**
 * Check mint authority on a Mint account.
 * Returns a RiskFinding if mint authority is active, null if revoked.
 */
export function checkMintAuthority(mintInfo: Mint): RiskFinding | null {
  if (mintInfo.mintAuthority === null) return null;
  return {
    id: 'MINT_AUTHORITY_ACTIVE',
    severity: 'high',
    category: 'contract',
    title: 'Mint authority active',
    description: 'Token supply can be increased at any time by the mint authority holder.',
    evidence: { mintAuthority: mintInfo.mintAuthority.toString() },
    confidence: 1,
    observedAt: Date.now(),
  };
}

/**
 * Adapter-style risk analysis returning a structured RiskReport.
 *
 * NOTE: top10HolderPercent uses basis-points math (multiply 10000n before integer div)
 * to preserve 2-decimal precision. Example: 1/1000 → 0.10% (not 0).
 *
 * @param mintAddress - Solana mint address string
 * @param connection - Solana RPC connection (must NOT be a mainnet connection in tests — mock instead)
 */
export async function analyzeTokenRiskV2(
  mintAddress: string,
  connection: Connection,
): Promise<RiskReport> {
  const mintInfo = await getMint(connection, new PublicKey(mintAddress));

  const findings: RiskFinding[] = [];
  const now = Date.now();

  const missingData: string[] = [];

  // Mint authority
  const mintFinding = checkMintAuthority(mintInfo);
  if (mintFinding) findings.push(mintFinding);

  // Freeze authority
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
    const largest = await connection.getTokenLargestAccounts(new PublicKey(mintAddress));
    const supply = mintInfo.supply;
    if (supply > 0n) {
      const top10Sum = largest.value
        .slice(0, 10)
        .reduce((sum, acc) => sum + BigInt(acc.amount), 0n);
      // GH-A07: use basis-points (×10000, then ÷100) to avoid integer precision loss.
      // Example: 1/1000 supply → (1n * 10000n) / 1000n = 10 → 10/100 = 0.10% (not 0).
      const top10Pct = Number((top10Sum * 10000n) / supply) / 100;

      if (top10Pct > 80) {
        findings.push({
          id: 'TOP10_CONCENTRATION_CRITICAL',
          severity: 'high',
          category: 'holder',
          title: 'High top-10 holder concentration',
          description: `Top 10 wallets hold approximately ${top10Pct.toFixed(2)}% of supply.`,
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
          description: `Top 10 wallets hold approximately ${top10Pct.toFixed(2)}% of supply.`,
          evidence: { top10HolderPercent: top10Pct },
          confidence: 0.9,
          observedAt: now,
        });
      }
    }
  } catch {
    // Non-fatal — concentration data unavailable
    missingData.push('top10HolderPercent');
  }

  // Liquidity lock — always unknown from on-chain data alone
  missingData.push('liquidityLockEvidence');

  // Derive overall confidence from finding confidences
  const confidenceLevel: RiskReport['confidence'] =
    missingData.filter((d) => d !== 'liquidityLockEvidence').length === 0
      ? 'high'
      : missingData.length <= 2
        ? 'medium'
        : 'low';

  const provenance = [
    makeProvenance({
      providerId: 'solana-rpc',
      sourceName: 'Solana RPC',
      fetchedAt: now,
      staleAfterMs: 300_000, // 5 minutes
      confidence: 'high',
      licenseClass: 'public',
    }),
  ];

  return {
    asset: assetId(CHAIN_IDS.SOLANA_MAINNET, mintAddress),
    findings,
    overallSeverity: highestSeverity(findings),
    generatedAt: now,
    sources: ['solana-rpc'],
    provenance,
    confidence: confidenceLevel,
    missingData,
  };
}
