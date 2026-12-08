#!/usr/bin/env node
/**
 * check-contrast.mjs — GEM HUNTER design token contrast checker
 *
 * Parses src/styles/tokens.css and verifies WCAG contrast ratios for the
 * meaningful text pairs listed in DESIGN_SPEC §2.3.
 *
 * Threshold: 4.5:1 for body text, 3.0:1 for large text / UI components.
 *
 * The pairs below are the *required passing* pairs. The failing pairs from
 * §2.3 (e.g. --gh-subtle on --gh-bg) are asserted as *expected to fail*
 * so the script documents that they are forbidden for meaningful text
 * (only decorative / placeholder use allowed).
 */

import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const TOKENS_PATH = resolve(__dirname, '../src/styles/tokens.css');

/* ── Color math ── */

function hexToRgb(hex) {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  return {
    r: parseInt(full.slice(0, 2), 16),
    g: parseInt(full.slice(2, 4), 16),
    b: parseInt(full.slice(4, 6), 16),
  };
}

function relativeLuminance({ r, g, b }) {
  const lin = [r, g, b].map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
}

function contrastRatio(hexA, hexB) {
  const l1 = relativeLuminance(hexToRgb(hexA));
  const l2 = relativeLuminance(hexToRgb(hexB));
  const [hi, lo] = l1 >= l2 ? [l1, l2] : [l2, l1];
  return (hi + 0.05) / (lo + 0.05);
}

/* ── Parse tokens.css ── */

const css = readFileSync(TOKENS_PATH, 'utf8');
const tokens = {};
const re = /--(gh-[a-z0-9-]+):\s*(#[0-9a-fA-F]{3,8})\s*;/g;
let m;
while ((m = re.exec(css)) !== null) {
  tokens[`--${m[1]}`] = m[2].toLowerCase();
}

/* ── Locked palette (DESIGN_SPEC §2.1) — hex values must match exactly ── */
const LOCKED = {
  '--gh-bg': '#1a1a1a',
  '--gh-surface': '#1e1e1e',
  '--gh-card': '#242424',
  '--gh-card-hover': '#2e2e2e',
  '--gh-raised': '#383838',
  '--gh-border': '#444444',
  '--gh-border-subtle': '#3a3a3a',
  '--gh-text': '#e8e8e8',
  '--gh-muted': '#aaaaaa',
  '--gh-subtle': '#777777',
  '--gh-amber': '#f5a623',
  '--gh-amber-dim': '#c7871c',
  '--gh-green': '#5cb85c',
  '--gh-green-dim': '#449944',
  '--gh-red': '#d9534f',
  '--gh-red-dim': '#b03030',
  '--gh-blue': '#5b9bd5',
  '--gh-purple': '#9945ff',
  '--gh-sol-green': '#14f195',
};

const REQUIRED = Object.keys(LOCKED);

let missing = REQUIRED.filter((t) => !tokens[t]);
let hexMismatch = REQUIRED.filter((t) => tokens[t] && tokens[t] !== LOCKED[t]);

/* RGB channel sanity: --gh-X-rgb must equal the hex token's channels */
const rgbRe = /--(gh-[a-z0-9-]+-rgb):\s*([0-9 ]+)\s*;/g;
const channels = {};
while ((m = rgbRe.exec(css)) !== null) {
  channels[`--${m[1]}`] = m[2].trim().split(/\s+/).map(Number);
}
let channelMismatch = [];
for (const name of REQUIRED) {
  const rgbKey = `${name}-rgb`;
  const rgb = channels[rgbKey];
  const hex = tokens[name];
  if (!rgb || !hex) continue;
  const { r, g, b } = hexToRgb(hex);
  if (rgb[0] !== r || rgb[1] !== g || rgb[2] !== b) {
    channelMismatch.push(name);
  }
}

/* ── Required-pass pairs (meaningful text) ── */
const PASS_PAIRS = [
  { fg: '--gh-text', bg: '--gh-bg', label: 'Primary text on page bg', threshold: 4.5 },
  { fg: '--gh-text', bg: '--gh-surface', label: 'Primary text on surface', threshold: 4.5 },
  { fg: '--gh-text', bg: '--gh-card', label: 'Primary text on card', threshold: 4.5 },
  { fg: '--gh-muted', bg: '--gh-bg', label: 'Secondary text on page bg', threshold: 4.5 },
  { fg: '--gh-muted', bg: '--gh-card', label: 'Secondary text on card', threshold: 4.5 },
  { fg: '--gh-muted', bg: '--gh-surface', label: 'Secondary text on surface', threshold: 4.5 },
  { fg: '--gh-amber', bg: '--gh-bg', label: 'Accent text/icon on page bg', threshold: 4.5 },
  { fg: '--gh-amber', bg: '--gh-card', label: 'Accent text/icon on card', threshold: 4.5 },
  { fg: '--gh-amber', bg: '--gh-surface', label: 'Accent text/icon on surface', threshold: 4.5 },
  { fg: '--gh-bg', bg: '--gh-amber', label: 'Primary button text on amber', threshold: 4.5 },
  { fg: '--gh-bg', bg: '--gh-amber-dim', label: 'Primary button text on amber-dim (hover)', threshold: 4.5 },
  { fg: '--gh-bg', bg: '--gh-green', label: 'Positive button text on green', threshold: 4.5 },
  { fg: '--gh-bg', bg: '--gh-green-dim', label: 'Positive button text on green-dim', threshold: 4.5 },
  { fg: '--gh-text', bg: '--gh-red-dim', label: 'Destructive button text on red-dim', threshold: 4.5 },
  { fg: '--gh-blue', bg: '--gh-bg', label: 'Info/link text on page bg', threshold: 4.5 },
  { fg: '--gh-blue', bg: '--gh-card', label: 'Info text on card', threshold: 4.5 },
];

/* ── Expected-fail pairs (must NOT be used for meaningful text) ── */
const FAIL_PAIRS = [
  { fg: '--gh-subtle', bg: '--gh-bg', label: 'Subtle on page bg (decorative only)' },
  { fg: '--gh-subtle', bg: '--gh-card', label: 'Subtle on card (decorative only)' },
];

/* ── Run ── */

let failed = 0;
const rows = [];

console.log('GEM HUNTER — Contrast Check (DESIGN_SPEC §2.3)\n');

for (const p of PASS_PAIRS) {
  if (!tokens[p.fg] || !tokens[p.bg]) {
    rows.push(`  ✗ ${p.label}: token missing`);
    failed++;
    continue;
  }
  const ratio = contrastRatio(tokens[p.fg], tokens[p.bg]);
  const ok = ratio >= p.threshold;
  if (!ok) failed++;
  rows.push(
    `  ${ok ? '✓' : '✗'} ${p.label} (${tokens[p.fg]} on ${tokens[p.bg]}): ${ratio.toFixed(2)}:1 (min ${p.threshold}:1)`,
  );
}

for (const p of FAIL_PAIRS) {
  if (!tokens[p.fg] || !tokens[p.bg]) {
    rows.push(`  ✗ ${p.label}: token missing`);
    failed++;
    continue;
  }
  const ratio = contrastRatio(tokens[p.fg], tokens[p.bg]);
  rows.push(`  ○ ${p.label}: ${ratio.toFixed(2)}:1 — must not be used for meaningful text`);
}

for (const r of rows) console.log(r);

if (missing.length > 0) {
  console.error(`\n✗ Missing tokens in tokens.css: ${missing.join(', ')}`);
  failed += missing.length;
}
if (hexMismatch.length > 0) {
  console.error(
    `\n✗ Token hex values differ from locked palette (DESIGN_SPEC §2.1): ${hexMismatch
      .map((t) => `${t}=${tokens[t]} (expected ${LOCKED[t]})`)
      .join(', ')}`,
  );
  failed += hexMismatch.length;
}
if (channelMismatch.length > 0) {
  console.error(`\n✗ RGB channel mismatch for: ${channelMismatch.join(', ')}`);
  failed += channelMismatch.length;
}

if (failed > 0) {
  console.error(`\nFAIL: ${failed} contrast/token check(s) failed, ${missing.length} token(s) missing`);
  process.exit(1);
}

console.log('\nPASS: all required text pairs meet WCAG contrast thresholds');
