#!/usr/bin/env node
/**
 * check-no-raw-hex.mjs — GEM HUNTER raw hex literal scanner
 *
 * Scans all .ts/.tsx files under src for raw hex color literals
 * Excluded:
 *   - src/styles/**           (token files — hex allowed here)
 *   - tailwind.config.ts      (token references)
 *   - opengraph-image.tsx / icon files (need real colors for static assets)
 *   - lines with an `allow-hex: <reason>` comment
 *
 * MODE: WARNING for now (baseline migration). Becomes an error in phase 08.
 */

import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');
const SRC = join(ROOT, 'src');

const HEX_RE = /#[0-9a-fA-F]{3,8}\b/g;

const EXCLUDE_DIR_PARTS = ['node_modules', '.next'];
const EXCLUDE_FILE_PATTERNS = [
  /src[\\\/]styles[\\\/]/,
  /opengraph-image/i,
  /icon\.(svg|ico|png|ts|tsx)$/i,
];

function* walk(dir) {
  for (const entry of readdirSync(dir)) {
    if (EXCLUDE_DIR_PARTS.includes(entry)) continue;
    const full = join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) {
      yield* walk(full);
    } else if (/\.(ts|tsx)$/.test(entry)) {
      yield full;
    }
  }
}

function isExcluded(rel) {
  return EXCLUDE_FILE_PATTERNS.some((re) => re.test(rel));
}

const findings = [];
let filesScanned = 0;

for (const file of walk(SRC)) {
  const rel = relative(ROOT, file);
  if (isExcluded(rel)) continue;
  filesScanned++;
  const lines = readFileSync(file, 'utf8').split(/\r?\n/);
  lines.forEach((line, i) => {
    if (/allow-hex:/.test(line)) return;
    const matches = line.match(HEX_RE);
    if (matches) {
      findings.push({ file: rel, line: i + 1, hexes: matches, text: line.trim().slice(0, 100) });
    }
  });
}

console.log('GEM HUNTER — Raw Hex Literal Check\n');
console.log(`Files scanned: ${filesScanned}`);

if (findings.length === 0) {
  console.log('PASS: no raw hex literals found');
  process.exit(0);
}

console.log(`\nWARNING: ${findings.length} line(s) contain raw hex literals:\n`);
for (const f of findings) {
  console.log(`  ${f.file}:${f.line}  ${f.hexes.join(', ')}`);
  console.log(`    > ${f.text}`);
}
console.log('\nNOTE: This check is a WARNING during migration (phases 04-08).');
console.log('It will become a hard error at the end of phase 08.');
console.log('To suppress a specific line, add: // allow-hex: <reason>');
process.exit(0);
