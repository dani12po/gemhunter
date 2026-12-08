import type { TokenData } from './types';

/**
 * Hitung skor utama 0-100 berdasarkan data token
 */
export function hitungSkor(token: TokenData): number {
  let skor = 0;

  // 1. Rasio Vol/Liq
  if (token.liquidity > 0) {
    const rasio = token.volume24h / token.liquidity;
    skor += Math.min(rasio / 5, 1) * 25;
  }

  // 2. Price Momentum
  const momentum =
    (token.priceChange5m || 0) * 0.3 +
    (token.priceChange1h || 0) * 0.4 +
    (token.priceChange6h || 0) * 0.2 +
    (token.priceChange24h || 0) * 0.1;
  skor += Math.min(Math.max(momentum / 50, 0), 1) * 30;

  // 3. Umur Token
  // GH-F02 fix: use Number.isFinite and > 0 so that ageHours=0/NaN/null = no bonus (unknown age)
  const umur = token.ageHours;
  if (Number.isFinite(umur) && umur > 0) {
    if (umur < 0.5) skor += 25;
    else if (umur < 1) skor += 22;
    else if (umur < 3) skor += 18;
    else if (umur < 6) skor += 14;
    else if (umur < 12) skor += 10;
    else if (umur < 24) skor += 6;
    else if (umur < 48) skor += 3;
  }

  // 4. Txn 24j
  skor += Math.min(token.txCount24h / 5000, 1) * 10;

  // 5. MCap rendah
  // GH-F02 fix: mcap=0/null/undefined/NaN = unknown → 0 pts (not "mcap rendah")
  const mcap = token.marketCap;
  const mcapKnown = typeof mcap === 'number' && Number.isFinite(mcap) && mcap > 0;
  if (mcapKnown) {
    if (mcap <= 100_000) skor += 10;
    else if (mcap <= 250_000) skor += 8;
    else if (mcap <= 500_000) skor += 6;
    else if (mcap <= 1_000_000) skor += 3;
    else if (mcap <= 5_000_000) skor += 1;
  }

  // Bonus buy pressure
  if (token.buys24h > 0 && token.txCount24h > 0) {
    const pctBuy = token.buys24h / token.txCount24h;
    if (pctBuy >= 0.7) skor += 8;
    else if (pctBuy >= 0.6) skor += 5;
    else if (pctBuy >= 0.5) skor += 2;
  }

  // Bonus boosted
  if (token.isBoosted) skor += 5;

  // Bonus volume 5m
  if (token.liquidity > 0 && token.volume5m > 0) {
    const rasio5m = token.volume5m / token.liquidity;
    if (rasio5m >= 0.1) skor += 5;
    else if (rasio5m >= 0.05) skor += 3;
  }

  return Math.round(Math.min(Math.max(skor, 0), 100));
}

/**
 * Gem Score label
 */
export function hitungGemScore(token: TokenData): string {
  let poin = 0;

  // GH-F02 fix: use Number.isFinite + > 0 for age (not || fallback)
  const age = token.ageHours;
  if (Number.isFinite(age) && age > 0) {
    if (age < 1) poin += 4;
    else if (age < 3) poin += 3;
    else if (age < 6) poin += 2;
  }

  if (token.priceChange1h > 50) poin += 3;
  else if (token.priceChange1h > 20) poin += 2;
  else if (token.priceChange1h > 5) poin += 1;

  if (token.liquidity > 0) {
    const r = token.volume24h / token.liquidity;
    if (r > 10) poin += 3;
    else if (r > 5) poin += 2;
    else if (r > 2) poin += 1;
  }

  // GH-F02 fix: mcap=0/null/undefined = unknown → 0 pts
  const mcap = token.marketCap;
  const mcapKnown = typeof mcap === 'number' && Number.isFinite(mcap) && mcap > 0;
  if (mcapKnown) {
    if (mcap < 100_000) poin += 3;
    else if (mcap < 300_000) poin += 2;
    else if (mcap < 500_000) poin += 1;
  }

  if (token.txCount24h > 0 && token.buys24h / token.txCount24h > 0.65) poin += 2;
  if (token.isBoosted) poin += 2;

  if (poin >= 14) return 'ULTRA GEM';
  if (poin >= 10) return 'GEM';
  if (poin >= 7) return 'POTENTIAL';
  if (poin >= 4) return 'WATCH';
  return 'NORMAL';
}

/**
 * Deteksi red flag
 */
export function deteksiRedFlag(
  token: TokenData,
  snapshot: Record<string, number> | null,
): string[] {
  const flags: string[] = [];

  if (snapshot && snapshot.liquidity > 0) {
    const drop = (snapshot.liquidity - token.liquidity) / snapshot.liquidity;
    if (drop > 0.3) flags.push('Liquidity turun >30%');
    else if (drop > 0.2) flags.push('Liquidity turun >20%');
  }

  if (token.top10HolderPercent && token.top10HolderPercent > 80) flags.push('Top 10 holder >80%');
  else if (token.top10HolderPercent && token.top10HolderPercent > 60)
    flags.push('Top 10 holder >60%');

  if (!token.website && !token.twitter && !token.telegram && !token.discord) {
    flags.push('Tidak ada website/sosmed');
  }

  if (snapshot && snapshot.volume24h > 0) {
    const spike = (token.volume24h - snapshot.volume24h) / snapshot.volume24h;
    if (spike > 10) flags.push('Volume spike >1000%');
    else if (spike > 5) flags.push('Volume spike >500%');
  }

  if (token.txCount24h > 10) {
    const pctSell = token.sells24h / token.txCount24h;
    if (pctSell > 0.75) flags.push('Sell pressure >75%');
    else if (pctSell > 0.65) flags.push('Sell pressure >65%');
  }

  if (token.liquidity > 0 && token.liquidity < 3000) flags.push('Liquidity <$3K');
  else if (token.liquidity > 0 && token.liquidity < 8000) flags.push('Liquidity rendah');

  if (snapshot && snapshot.harga > 0) {
    const priceDrop = (snapshot.harga - token.harga) / snapshot.harga;
    if (priceDrop > 0.5) flags.push('Harga turun >50%');
  }

  return flags;
}

/**
 * Badge class berdasarkan skor
 */
export function getBadgeClass(skor: number): string {
  if (skor >= 80) return 'score-ultra';
  if (skor >= 70) return 'score-green';
  if (skor >= 50) return 'score-yellow';
  if (skor >= 30) return 'score-orange';
  return 'score-red';
}

// ---------------------------------------------------------------------------
// New structured scoring functions (Phase 04)
// ---------------------------------------------------------------------------

export interface ScoreResult {
  score: number; // 0-100
  reasons: string[];
  confidence: 'high' | 'medium' | 'low';
  missingData: string[];
}

/**
 * Calculate opportunity score 0-100.
 * Higher = more attractive opportunity.
 * Weights: volume quality 25%, momentum 25%, liquidity depth 20%, age factor 15%, buy pressure 15%.
 */
export function calculateOpportunityScore(token: TokenData): ScoreResult {
  let score = 0;
  const reasons: string[] = [];
  const missingData: string[] = [];

  // --- Volume quality (25 pts) ---
  if (token.liquidity <= 0) {
    missingData.push('volumeQuality');
  } else {
    const ratio = token.volume24h / token.liquidity;
    let pts = 0;
    if (ratio >= 5) pts = 25;
    else if (ratio >= 2) pts = 18;
    else if (ratio >= 1) pts = 12;
    else if (ratio >= 0.5) pts = 6;
    score += pts;
    if (pts > 0) reasons.push(`Volume/liquidity ratio ${ratio.toFixed(2)} (+${pts}pts)`);
  }

  // --- Momentum / price change (25 pts) ---
  const p5m = token.priceChange5m ?? 0;
  const p1h = token.priceChange1h ?? 0;
  const p6h = token.priceChange6h ?? 0;
  const p24h = token.priceChange24h ?? 0;
  const composite = p5m * 0.3 + p1h * 0.4 + p6h * 0.2 + p24h * 0.1;
  if (p5m === 0 && p1h === 0 && p6h === 0 && p24h === 0) {
    missingData.push('priceChanges');
  } else {
    // Map composite 0→0, 50→25, clamped 0-25
    const pts = Math.min(Math.max(Math.round((composite / 50) * 25), 0), 25);
    score += pts;
    if (pts > 0) reasons.push(`Price momentum ${composite.toFixed(1)} (+${pts}pts)`);
  }

  // --- Liquidity depth (20 pts) ---
  const liq = token.liquidity ?? 0;
  let liqPts = 0;
  if (liq >= 100_000) liqPts = 20;
  else if (liq >= 50_000) liqPts = 16;
  else if (liq >= 20_000) liqPts = 12;
  else if (liq >= 5_000) liqPts = 7;
  else if (liq >= 1_000) liqPts = 3;
  score += liqPts;
  if (liqPts > 0) reasons.push(`Liquidity $${liq.toLocaleString()} (+${liqPts}pts)`);

  // --- Age factor (15 pts) ---
  const age = token.ageHours ?? 999;
  let agePts = 0;
  if (age < 1) agePts = 15;
  else if (age < 3) agePts = 12;
  else if (age < 6) agePts = 9;
  else if (age < 12) agePts = 6;
  else if (age < 24) agePts = 3;
  score += agePts;
  if (agePts > 0) reasons.push(`Age ${age.toFixed(1)}h (+${agePts}pts)`);

  // --- Buy pressure (15 pts) ---
  if (!token.txCount24h || token.txCount24h <= 0) {
    missingData.push('buyPressure');
  } else {
    const pctBuy = token.buys24h / token.txCount24h;
    let bpPts = 0;
    if (pctBuy >= 0.7) bpPts = 15;
    else if (pctBuy >= 0.6) bpPts = 10;
    else if (pctBuy >= 0.5) bpPts = 5;
    score += bpPts;
    if (bpPts > 0) reasons.push(`Buy pressure ${(pctBuy * 100).toFixed(0)}% (+${bpPts}pts)`);
  }

  const finalScore = Math.round(Math.min(Math.max(score, 0), 100));

  let confidence: ScoreResult['confidence'];
  if (missingData.length === 0) confidence = 'high';
  else if (missingData.length <= 2) confidence = 'medium';
  else confidence = 'low';

  return { score: finalScore, reasons, confidence, missingData };
}

/**
 * Calculate risk score 0-100.
 * Higher = higher risk.
 * Weights: mint authority 25%, freeze authority 15%, top-10 concentration 25%, liquidity lock flag 15%, suspicious patterns 15%.
 *
 * Phase 06 change: removed the constant +20 "no liquidity lock evidence" score adder.
 * Instead, liquidityLock status is exposed as a flag: 'liquidityLock: unknown' (GH-F07 fix).
 * This flag does NOT affect the numeric score.
 */
export function calculateRiskScore(token: TokenData): ScoreResult {
  let score = 0;
  const reasons: string[] = [];
  const missingData: string[] = [];

  // --- Mint authority (25 pts) ---
  if (token.risk?.details == null) {
    missingData.push('mintAuthority');
  } else if (token.risk.details.mintAuthorityRevoked === false) {
    score += 25;
    reasons.push('Mint authority active (+25pts)');
  }

  // --- Freeze authority (15 pts) ---
  if (token.risk?.details == null) {
    missingData.push('freezeAuthority');
  } else if (token.risk.details.freezeAuthorityRevoked === false) {
    score += 15;
    reasons.push('Freeze authority active (+15pts)');
  }

  // --- Top-10 holder concentration (25 pts) ---
  if (token.top10HolderPercent == null) {
    missingData.push('top10HolderPercent');
  } else {
    let concPts = 0;
    if (token.top10HolderPercent > 80) concPts = 25;
    else if (token.top10HolderPercent > 60) concPts = 18;
    else if (token.top10HolderPercent > 40) concPts = 10;
    else if (token.top10HolderPercent > 20) concPts = 4;
    score += concPts;
    if (concPts > 0)
      reasons.push(`Top-10 concentration ${token.top10HolderPercent}% (+${concPts}pts)`);
  }

  // --- Liquidity lock evidence (flag only — does NOT affect score, GH-F07) ---
  // liquidityLockEvidence is always unknown from on-chain data alone.
  // Callers should display 'Liquidity lock: unknown' as an informational flag.
  missingData.push('liquidityLockEvidence');

  // --- Suspicious patterns (20 pts — raised from 15 to cover removed lock penalty) ---
  const flags = token.redFlags ?? [];
  let flagPts = 0;
  if (flags.length >= 4) flagPts = 20;
  else if (flags.length >= 2) flagPts = 12;
  else if (flags.length >= 1) flagPts = 5;
  score += flagPts;
  if (flagPts > 0) reasons.push(`${flags.length} red flag(s) (+${flagPts}pts)`);

  const finalScore = Math.round(Math.min(Math.max(score, 0), 100));

  const knownMissing = missingData.filter((d) => d !== 'liquidityLockEvidence');
  let confidence: ScoreResult['confidence'];
  if (token.risk?.details != null && knownMissing.length <= 1) confidence = 'high';
  else if (token.risk?.details != null || knownMissing.length <= 2) confidence = 'medium';
  else confidence = 'low';

  return { score: finalScore, reasons, confidence, missingData };
}
