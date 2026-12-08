/**
 * Formatting utilities for display.
 *
 * Legacy helpers (formatAngka, formatHarga, formatUmur, fmtNum, escHtml)
 * are kept for backwards compatibility with existing pages.
 * New semantic helpers follow DESIGN_SPEC §4 (numbers are the star).
 */

/* ══════════════════ New utilities (Prompt 03 T2) ══════════════════ */

/**
 * Format a USD amount. Small values get 2–4 decimals, large values get compact notation.
 */
export function formatUsd(n: number, opts?: { compact?: boolean }): string {
  if (!isFinite(n)) return '$0.00';
  const abs = Math.abs(n);
  if (opts?.compact && abs >= 1_000_000) return `$${formatCompact(n)}`;
  if (abs >= 1000) return `$${n.toLocaleString('en-US', { maximumFractionDigits: 0 })}`;
  if (abs >= 1) return `$${n.toFixed(2)}`;
  if (abs >= 0.01) return `$${n.toFixed(4)}`;
  if (abs === 0) return '$0.00';
  return `$${n.toPrecision(3)}`;
}

/**
 * Compact number notation: 1.2K / 34.5M / 1.2B / 3.4T.
 */
export function formatCompact(n: number): string {
  if (!isFinite(n)) return '0';
  const abs = Math.abs(n);
  if (abs >= 1e12) return `${(n / 1e12).toFixed(1)}T`;
  if (abs >= 1e9) return `${(n / 1e9).toFixed(1)}B`;
  if (abs >= 1e6) return `${(n / 1e6).toFixed(1)}M`;
  if (abs >= 1e3) return `${(n / 1e3).toFixed(1)}K`;
  if (abs >= 1) return String(Math.round(n));
  if (abs === 0) return '0';
  return n.toPrecision(2);
}

/**
 * Percentage with explicit +/- sign. 0 renders as "0.00%" (neutral).
 */
export function formatPercent(n: number, decimals = 2): string {
  if (!isFinite(n)) return '—';
  const sign = n > 0 ? '+' : '';
  return `${sign}${n.toFixed(decimals)}%`;
}

/**
 * Token price with subscript notation for very small numbers.
 * Examples:
 *   1.234        → "1.234"
 *   0.001234     → "0.001234"
 *   0.00001234   → "0.0₄1234"
 *   0.000001234  → "0.0₅1234"
 *   0.00000001234→ "0.0₈1234"
 */
export function formatPrice(n: number): string {
  if (!isFinite(n)) return '—';
  if (n === 0) return '0';
  const abs = Math.abs(n);
  if (abs >= 1) return n.toLocaleString('en-US', { maximumFractionDigits: 4 });
  if (abs >= 0.001) {
    const trimmed = n.toFixed(6).replace(/0+$/, '').replace(/\.$/, '');
    return trimmed;
  }
  // 0 < |n| < 0.001 → subscript notation
  const sign = n < 0 ? '-' : '';
  const [mant, exp] = n.toExponential(6).split('e');
  const exp10 = -parseInt(exp, 10); // e.g. 1.234e-5 → exp10 = 5 → 4 zeros then digits
  const subscript = String(exp10 - 1);
  const digits = mant.replace('.', '').replace(/0+$/, '');
  return `${sign}0.0${subscript}${digits}`;
}

/**
 * Truncate a Solana address: "abcd…wxyz".
 */
export function shortAddress(addr: string, lead = 4, tail = 4): string {
  if (!addr || typeof addr !== 'string') return '';
  if (addr.length <= lead + tail + 1) return addr;
  return `${addr.slice(0, lead)}…${addr.slice(-tail)}`;
}

/**
 * Relative time: "12s ago", "5m ago", "3h ago", "2d ago".
 * `date` accepts a Date, ms timestamp, or ISO string.
 */
export function timeAgo(date: Date | number | string): string {
  const t = date instanceof Date ? date.getTime() : typeof date === 'number' ? date : Date.parse(date);
  if (!isFinite(t)) return '—';
  const diff = Date.now() - t;
  const s = Math.floor(diff / 1000);
  if (s < 0) return 'just now';
  if (s < 60) return `${s}s ago`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 30) return `${d}d ago`;
  const mo = Math.floor(d / 30);
  if (mo < 12) return `${mo}mo ago`;
  return `${Math.floor(mo / 12)}y ago`;
}

/* ══════════════════ Legacy helpers (kept for old pages) ══════════════════ */

export function formatAngka(n: number): string {
  if (!n || n === 0) return '0';
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(2) + 'M';
  if (n >= 1_000) return (n / 1_000).toFixed(1) + 'K';
  return n.toFixed(2);
}

export function formatHarga(n: number): string {
  if (!n || n === 0) return '0';
  if (n >= 1) return n.toFixed(4);
  if (n >= 0.01) return n.toFixed(6);
  if (n >= 0.0001) return n.toFixed(8);
  return n.toExponential(4);
}

export function formatUmur(jam: number): string {
  if (!jam && jam !== 0) return '—';
  if (jam < 1 / 60) return '<1m';
  if (jam < 1) return Math.round(jam * 60) + 'm';
  if (jam < 24) return jam.toFixed(1) + 'j';
  return Math.floor(jam / 24) + 'h ' + Math.round(jam % 24) + 'j';
}

export function fmtNum(n: number): string {
  if (!n) return '0';
  if (n >= 1000) return (n / 1000).toFixed(1) + 'K';
  return String(n);
}

export function escHtml(s: string): string {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
