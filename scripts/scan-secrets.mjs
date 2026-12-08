#!/usr/bin/env node
// Secret scanner — exits 1 when a potential secret is found in tracked source.
// Scans the repo except node_modules, .next, .git, package-lock.json and binary files.
// Patterns: agentrouter-style keys, PEM blocks, 64-byte arrays, JSON apiKey fields.

import { readdirSync, statSync, readFileSync } from 'fs';
import { join, relative } from 'path';

const ROOT = process.cwd();
const EXCLUDED_DIRS = new Set([
  'node_modules',
  '.next',
  '.git',
  'dist',
  'out',
  'build',
  'coverage',
]);

const PATTERNS = [
  { name: 'sk-prefixed key', re: /sk-[A-Za-z0-9]{20,}/ },
  { name: 'private key PEM header', re: /-----BEGIN [A-Z ]*PRIVATE KEY-----/ },
  {
    name: '64-byte array literal',
    re: /\[\s*(?:0[xX][0-9a-fA-F]{1,2}\s*,\s*){63}0[xX][0-9a-fA-F]{1,2}\s*\]/,
  },
  { name: 'json apiKey field', re: /apiKey"?\s*:\s*"[^"]{16,}"/ },
];

function listFiles(dir) {
  const out = [];
  for (const entry of readdirSync(dir)) {
    if (EXCLUDED_DIRS.has(entry)) continue;
    const full = join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) {
      out.push(...listFiles(full));
    } else if (
      /\.(ts|tsx|js|jsx|mjs|cjs|json|yaml|yml|env|md|txt|example|toml|cfg|conf|ini|pem|key)$/i.test(
        entry,
      )
    ) {
      out.push(full);
    }
  }
  return out;
}

function isBinary(buf) {
  return buf.includes(0);
}

export function scanRepo(root = ROOT) {
  const findings = [];
  const files = listFiles(root).filter(
    (f) => !f.endsWith('package-lock.json') && !f.includes('scan-secrets.mjs'),
  );
  for (const file of files) {
    let content;
    try {
      const buf = readFileSync(file);
      if (isBinary(buf)) continue;
      content = buf.toString('utf-8');
    } catch {
      continue;
    }
    const rel = relative(root, file);
    // The example env file is allowed to contain placeholder keys
    if (rel === '.env.local.example') continue;
    for (const { name, re } of PATTERNS) {
      const m = re.exec(content);
      if (m) {
        findings.push({ file: rel, name, match: `${m[0].slice(0, 8)}…` });
      }
    }
  }
  return findings;
}

// CLI mode
import { pathToFileURL } from 'url';
const isMain =
  process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  const findings = scanRepo();
  if (findings.length > 0) {
    console.error('POTENTIAL SECRETS FOUND:');
    for (const f of findings) {
      console.error(`  ${f.file}: ${f.name} (${f.match})`);
    }
    process.exit(1);
  }
  console.log('No secrets detected.');
}
