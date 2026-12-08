import { describe, it, expect, vi, beforeEach } from 'vitest';
import { PublicKey } from '@solana/web3.js';

// Mock @solana/spl-token before importing the module under test
vi.mock('@solana/spl-token', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@solana/spl-token')>();
  return {
    ...actual,
    getMint: vi.fn(),
  };
});

import { getMint } from '@solana/spl-token';
import { analyzeTokenRiskV2, checkMintAuthority } from '../scanner/riskAnalyzer';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const MINT_ADDRESS = 'So11111111111111111111111111111111111111112';
const SOME_KEY = new PublicKey('7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU');

function makeMintInfo(
  overrides: Partial<{
    mintAuthority: PublicKey | null;
    freezeAuthority: PublicKey | null;
    supply: bigint;
    decimals: number;
  }> = {},
) {
  return {
    address: new PublicKey(MINT_ADDRESS),
    mintAuthority: null,
    supply: 1_000_000_000n,
    decimals: 9,
    isInitialized: true,
    freezeAuthority: null,
    tlvData: Buffer.alloc(0),
    ...overrides,
  };
}

/** Minimal mock connection — getMint is mocked, so this only needs getTokenLargestAccounts */
function makeConnection(largestAccounts?: { amount: string }[]) {
  return {
    getTokenLargestAccounts: vi.fn().mockResolvedValue({
      value: largestAccounts ?? [],
    }),
  } as any;
}

// ---------------------------------------------------------------------------
// analyzeTokenRiskV2
// ---------------------------------------------------------------------------

describe('analyzeTokenRiskV2', () => {
  beforeEach(() => {
    vi.mocked(getMint).mockReset();
  });

  it('mint authority present → finding MINT_AUTHORITY_ACTIVE, overallSeverity high, sources includes solana-rpc', async () => {
    vi.mocked(getMint).mockResolvedValue(makeMintInfo({ mintAuthority: SOME_KEY }) as any);
    const conn = makeConnection([]);

    const report = await analyzeTokenRiskV2(MINT_ADDRESS, conn);

    expect(report.findings.some((f) => f.id === 'MINT_AUTHORITY_ACTIVE')).toBe(true);
    expect(report.overallSeverity).toBe('high');
    expect(report.sources).toContain('solana-rpc');
  });

  it('mint authority absent → no MINT_AUTHORITY_ACTIVE finding', async () => {
    vi.mocked(getMint).mockResolvedValue(makeMintInfo({ mintAuthority: null }) as any);
    const conn = makeConnection([]);

    const report = await analyzeTokenRiskV2(MINT_ADDRESS, conn);

    expect(report.findings.some((f) => f.id === 'MINT_AUTHORITY_ACTIVE')).toBe(false);
  });

  it('freeze authority present → finding FREEZE_AUTHORITY_ACTIVE', async () => {
    vi.mocked(getMint).mockResolvedValue(makeMintInfo({ freezeAuthority: SOME_KEY }) as any);
    const conn = makeConnection([]);

    const report = await analyzeTokenRiskV2(MINT_ADDRESS, conn);

    expect(report.findings.some((f) => f.id === 'FREEZE_AUTHORITY_ACTIVE')).toBe(true);
  });

  it('freeze authority absent → no FREEZE_AUTHORITY_ACTIVE finding', async () => {
    vi.mocked(getMint).mockResolvedValue(makeMintInfo({ freezeAuthority: null }) as any);
    const conn = makeConnection([]);

    const report = await analyzeTokenRiskV2(MINT_ADDRESS, conn);

    expect(report.findings.some((f) => f.id === 'FREEZE_AUTHORITY_ACTIVE')).toBe(false);
  });

  it('both mint and freeze present → overallSeverity is high', async () => {
    vi.mocked(getMint).mockResolvedValue(
      makeMintInfo({ mintAuthority: SOME_KEY, freezeAuthority: SOME_KEY }) as any,
    );
    const conn = makeConnection([]);

    const report = await analyzeTokenRiskV2(MINT_ADDRESS, conn);

    expect(report.overallSeverity).toBe('high');
  });

  it('getMint throws → function throws and does NOT return empty findings', async () => {
    vi.mocked(getMint).mockRejectedValue(new Error('RPC failure'));
    const conn = makeConnection([]);

    await expect(analyzeTokenRiskV2(MINT_ADDRESS, conn)).rejects.toThrow();
  });
});

// ---------------------------------------------------------------------------
// checkMintAuthority
// ---------------------------------------------------------------------------

describe('checkMintAuthority', () => {
  it('mintAuthority = null → returns null', () => {
    const mintInfo = makeMintInfo({ mintAuthority: null });
    expect(checkMintAuthority(mintInfo as any)).toBeNull();
  });

  it('mintAuthority = someKey → returns RiskFinding with severity high', () => {
    const mintInfo = makeMintInfo({ mintAuthority: SOME_KEY });
    const finding = checkMintAuthority(mintInfo as any);
    expect(finding).not.toBeNull();
    expect(finding!.severity).toBe('high');
    expect(finding!.id).toBe('MINT_AUTHORITY_ACTIVE');
  });
});
