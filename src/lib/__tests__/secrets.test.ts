// GH-S01 regression: the repo must not contain committed secrets.
// Imports the shared scanner from scripts/scan-secrets.mjs and scans the
// real working tree (excluding node_modules/.next/lockfile — see scanner).

import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { mkdirSync, writeFileSync, rmSync } from 'fs';
import { join } from 'path';
import { scanRepo } from '../../../scripts/scan-secrets.mjs';

describe('Secret scanner (GH-S01)', () => {
  it('repo working tree contains no detectable secrets', () => {
    const findings = scanRepo();
    expect(
      findings,
      `findings: ${JSON.stringify(findings)}`,
    ).toEqual([]);
  });

  it('scanner detects a planted sk- key in a nested file', () => {
    const tmpRoot = join(process.cwd(), '.tmp-secretscan-test');
    mkdirSync(join(tmpRoot, 'nested'), { recursive: true });
    try {
      writeFileSync(
        join(tmpRoot, 'nested', 'config.yaml'),
        `apiKey: ${'sk-'}${'abcdefghijklmnopqrstuvwx'}\n`,
      );
      const findings = scanRepo(tmpRoot);
      expect(findings.length).toBeGreaterThanOrEqual(1);
      expect(findings[0].name).toContain('sk-prefixed key');
    } finally {
      rmSync(tmpRoot, { recursive: true, force: true });
    }
  });

  it('scanner detects a PEM private key header', () => {
    const tmpRoot = join(process.cwd(), '.tmp-secretscan-test2');
    mkdirSync(tmpRoot, { recursive: true });
    try {
      writeFileSync(
        join(tmpRoot, 'id.pem'),
        `${'-----BEGIN RSA '}${'PRIVATE KEY-----'}\nabc\n`,
      );
      const findings = scanRepo(tmpRoot);
      expect(findings.some((f: { name: string }) => f.name.includes('PEM'))).toBe(true);
    } finally {
      rmSync(tmpRoot, { recursive: true, force: true });
    }
  });
});
