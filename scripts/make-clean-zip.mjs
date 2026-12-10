#!/usr/bin/env node
/**
 * scripts/make-clean-zip.mjs
 *
 * Creates a clean zip of the project, excluding files that must never be
 * shared: secrets, build output, and editor/OS artefacts.
 *
 * Usage:
 *   node scripts/make-clean-zip.mjs [output-name]
 *
 * Default output: gemhunter-clean-<YYYYMMDD>.zip in the project root.
 *
 * Excluded:
 *   node_modules/     — dependencies (npm install recreates them)
 *   .next/            — build cache / output
 *   .env*             — all env files (EXCEPT .env.local.example)
 *   *.tsbuildinfo     — TypeScript incremental cache
 *   build-*.txt       — captured build output logs
 *   .git/             — version-control history
 *   coverage/         — test coverage reports
 *   playwright-report/ — e2e reports
 *   out/              — static export output
 */

import { readdirSync, statSync } from 'fs';
import { join, relative, basename } from 'path';

// ─── We use the Node.js built-in `node:zlib` for gzip but need a tar archive.
// Since we target Node ≥18 (project requirement), we can use the built-in
// `node:v8` serialiser? No — we write a simple uncompressed ZIP using
// manual ZIP spec (central directory) so there are no extra deps.
// ─────────────────────────────────────────────────────────────────────────────

const ROOT = process.cwd();

const EXCLUDED_DIRS = new Set([
  'node_modules',
  '.next',
  '.git',
  'dist',
  'out',
  'build',
  'coverage',
  'playwright-report',
]);

const EXCLUDED_PATTERNS = [
  /^\.env(?!\.local\.example$)/,  // exclude .env* except .env.local.example
  /\.tsbuildinfo$/,
  /^build-.*\.txt$/,
];

function shouldExclude(relPath) {
  const parts = relPath.split(/[\\/]/);
  // Exclude any path component that is an excluded dir
  if (parts.some((p) => EXCLUDED_DIRS.has(p))) return true;
  const name = basename(relPath);
  if (EXCLUDED_PATTERNS.some((re) => re.test(name))) return true;
  return false;
}

function collectFiles(dir, root) {
  const out = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const rel = relative(root, full).replace(/\\/g, '/');
    if (shouldExclude(rel)) continue;
    const st = statSync(full);
    if (st.isDirectory()) {
      out.push(...collectFiles(full, root));
    } else {
      out.push({ full, rel });
    }
  }
  return out;
}

// ─── Minimal ZIP writer ───────────────────────────────────────────────────────

function uint16LE(n) {
  const b = Buffer.alloc(2);
  b.writeUInt16LE(n);
  return b;
}
function uint32LE(n) {
  const b = Buffer.alloc(4);
  b.writeUInt32LE(n >>> 0);
  return b;
}

function crc32(buf) {
  const table = crc32.table ?? (crc32.table = buildCrc32Table());
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc = (crc >>> 8) ^ table[(crc ^ buf[i]) & 0xff];
  }
  return (crc ^ 0xffffffff) >>> 0;
}
function buildCrc32Table() {
  const t = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let j = 0; j < 8; j++) c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1;
    t[i] = c;
  }
  return t;
}

async function buildZip(files, outPath) {
  const entries = [];
  const chunks = [];

  for (const { full, rel } of files) {
    const { readFileSync } = await import('fs');
    let data;
    try {
      data = readFileSync(full);
    } catch {
      console.warn(`  skip (read error): ${rel}`);
      continue;
    }
    const nameBytes = Buffer.from(rel, 'utf8');
    const crc = crc32(data);
    const offset = chunks.reduce((s, c) => s + c.length, 0);

    // Local file header
    const lfh = Buffer.concat([
      Buffer.from([0x50, 0x4b, 0x03, 0x04]), // signature
      uint16LE(20),           // version needed
      uint16LE(0),            // flags
      uint16LE(0),            // compression (stored)
      uint16LE(0),            // mod time
      uint16LE(0),            // mod date
      uint32LE(crc),
      uint32LE(data.length),  // compressed size
      uint32LE(data.length),  // uncompressed size
      uint16LE(nameBytes.length),
      uint16LE(0),            // extra field length
      nameBytes,
    ]);
    chunks.push(lfh, data);

    entries.push({ nameBytes, crc, size: data.length, offset });
  }

  // Central directory
  const cdStart = chunks.reduce((s, c) => s + c.length, 0);
  for (const { nameBytes, crc, size, offset } of entries) {
    const cde = Buffer.concat([
      Buffer.from([0x50, 0x4b, 0x01, 0x02]), // signature
      uint16LE(20),           // version made by
      uint16LE(20),           // version needed
      uint16LE(0),            // flags
      uint16LE(0),            // compression
      uint16LE(0),            // mod time
      uint16LE(0),            // mod date
      uint32LE(crc),
      uint32LE(size),
      uint32LE(size),
      uint16LE(nameBytes.length),
      uint16LE(0),            // extra
      uint16LE(0),            // comment
      uint16LE(0),            // disk number
      uint16LE(0),            // internal attr
      uint32LE(0),            // external attr
      uint32LE(offset),
      nameBytes,
    ]);
    chunks.push(cde);
  }

  const cdEnd = chunks.reduce((s, c) => s + c.length, 0);
  const cdSize = cdEnd - cdStart;

  // End of central directory record
  const eocd = Buffer.concat([
    Buffer.from([0x50, 0x4b, 0x05, 0x06]),
    uint16LE(0),              // disk number
    uint16LE(0),              // disk with CD
    uint16LE(entries.length),
    uint16LE(entries.length),
    uint32LE(cdSize),
    uint32LE(cdStart),
    uint16LE(0),              // comment length
  ]);
  chunks.push(eocd);

  const { writeFileSync } = await import('fs');
  writeFileSync(outPath, Buffer.concat(chunks));
}

// ─── Main ─────────────────────────────────────────────────────────────────────

const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
const outName = process.argv[2] ?? `gemhunter-clean-${dateStr}.zip`;
const outPath = join(ROOT, outName);

console.log('Collecting files…');
const files = collectFiles(ROOT, ROOT);
console.log(`  ${files.length} files included`);

console.log(`Writing ${outName}…`);
await buildZip(files, outPath);

const { statSync: ss } = await import('fs');
const size = ss(outPath).size;
console.log(`Done. ${outName} (${(size / 1024 / 1024).toFixed(2)} MB)`);
console.log('\nRemember: this zip does NOT contain .env.local — distribute it safely.');
