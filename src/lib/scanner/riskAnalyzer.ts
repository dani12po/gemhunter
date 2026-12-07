import { Connection, PublicKey } from '@solana/web3.js';
import { getMint, type Mint } from '@solana/spl-token';
import type { RiskReport, RiskFinding, RiskSeverity } from '../chain/types';
import { CHAIN_IDS, assetId } from '../chain/types';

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
}

// WARNING: top10HolderPercent uses integer division (precision loss for small percentages).
// Example: 3 out of 1000 tokens → (3n * 100n) / 1000n = 0 (not 0.3).
async function _analyzeTokenRiskLegacy(
  connection: Connection,
  mint: string,
  tokenData: any
): Promise<RiskAnalysis> {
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

    if (!details.mintAuthorityRevoked) flags.push("[!] Mint authority aktif");
    else flags.push("[OK] Mint sudah direnounce");

    if (!details.freezeAuthorityRevoked) flags.push("[!] Freeze authority aktif");
    else flags.push("[OK] Freeze authority direnounce");

    // If we don't have top10HolderPercent from tokenData, try to estimate from largest accounts
    if (!details.top10HolderPercent) {
      try {
        const largest = await connection.getTokenLargestAccounts(new PublicKey(mint));
        const totalLargest = largest.value.reduce((sum, acc) => sum + BigInt(acc.amount), 0n);
        const supply = mintInfo.supply;
        if (supply > 0n) {
          details.top10HolderPercent = Number((totalLargest * 100n) / supply);
        }
      } catch (e) {
        console.error('Error fetching largest accounts:', e);
      }
    }
  } catch (e) {
    console.error('Risk analysis error (mint):', e);
    // Fallback to tokenData if RPC fails
    flags.push("[!] Gagal verifikasi on-chain");
  }

  // Holder concentration flags
  if (details.top10HolderPercent > 80) {
    flags.push(`[!] Top 10 holder: ${details.top10HolderPercent.toFixed(1)}% supply`);
  } else if (details.top10HolderPercent > 50) {
    flags.push(`[!] Top 10 holder: ${details.top10HolderPercent.toFixed(1)}% supply`);
  } else {
    flags.push(`[OK] Top 10 holder < 50% supply`);
  }

  // Liquidity flags
  if (details.liquidityUsd < 1000) {
    flags.push("[!] Liquidity sangat rendah (< $1000)");
  } else if (details.liquidityUsd < 5000) {
    flags.push("[!] Liquidity rendah ($1000-$5000)");
  } else {
    flags.push("[OK] Liquidity > $5000");
  }

  // Age flags
  if (details.poolAgeDays < 1) {
    flags.push("[!] Pool baru dibuat < 24 jam");
  } else if (details.poolAgeDays < 7) {
    flags.push("[!] Pool umur < 7 hari");
  } else {
    flags.push("[OK] Pool umur > 7 hari");
  }

  // Socials
  const hasSocials = tokenData.website || tokenData.twitter || tokenData.telegram;
  if (!hasSocials) {
    flags.push("[!] Tidak ada social links");
  }

  // Score calculation
  let score: 'HIGH' | 'MEDIUM' | 'LOW' = 'LOW';
  
  const isHigh = !details.mintAuthorityRevoked || 
                 !details.freezeAuthorityRevoked || 
                 details.top10HolderPercent > 80 || 
                 details.liquidityUsd < 1000 || 
                 details.poolAgeDays < 1;

  const isMedium = details.top10HolderPercent > 50 || 
                   details.liquidityUsd < 5000 || 
                   details.poolAgeDays < 7 ||
                   !hasSocials;

  if (isHigh) score = 'HIGH';
  else if (isMedium) score = 'MEDIUM';

  return { score, flags, details };
}

/** @deprecated Use analyzeTokenRiskV2 for new code. */
export const analyzeTokenRisk = _analyzeTokenRiskLegacy;

// ---------------------------------------------------------------------------
// Helpers for the new adapter-style API
// ---------------------------------------------------------------------------

function severityRank(s: RiskSeverity): number {
  switch (s) {
    case 'critical': return 4;
    case 'high':     return 3;
    case 'medium':   return 2;
    case 'low':      return 1;
    default:         return 0;
  }
}

function highestSeverity(findings: RiskFinding[]): RiskSeverity {
  if (findings.length === 0) return 'info';
  return findings.reduce<RiskFinding>((best, f) =>
    severityRank(f.severity) > severityRank(best.severity) ? f : best,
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
 * NOTE: top10HolderPercent uses integer division (precision loss for small percentages).
 * Example: 3 out of 1000 → (3n * 100n) / 1000n = 0 (not 0.3).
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
      // Integer division — precision loss for small percentages (documented above)
      const top10Pct = Number((top10Sum * 100n) / supply);

      if (top10Pct > 80) {
        findings.push({
          id: 'TOP10_CONCENTRATION_CRITICAL',
          severity: 'high',
          category: 'holder',
          title: 'High top-10 holder concentration',
          description: `Top 10 wallets hold approximately ${top10Pct}% of supply.`,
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
    asset: assetId(CHAIN_IDS.SOLANA_MAINNET, mintAddress),
    findings,
    overallSeverity: highestSeverity(findings),
    generatedAt: now,
    sources: ['solana-rpc'],
  };
}
