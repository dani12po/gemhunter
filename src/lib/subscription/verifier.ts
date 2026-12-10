/**
 * SubscriptionVerifier — on-chain subscription verification, no database.
 *
 * In mock mode (MOCK_SUBSCRIPTION_PROGRAM_ID set, NODE_ENV !== 'production'):
 *   reads MOCK_WALLET_PLAN_MAP (JSON: wallet → plan).
 *
 * In live mode: derives subscription PDA per wallet, calls Solana RPC
 *   getAccountInfo, deserializes 91-byte account layout.
 *
 * Server-only module. Never import from client components.
 * Secrets come from env vars — never NEXT_PUBLIC_ prefix.
 */

import { createHmac, timingSafeEqual } from 'crypto';
import { Connection, PublicKey } from '@solana/web3.js';
import type { ChainId, SubscriptionEntitlement, SubscriptionPlan } from '../chain/types';
import { CHAIN_IDS } from '../chain/types';
import { USDC_MINT } from '../constants';
import type { AiPlan } from '../ai/types';

// ─── Custom error ─────────────────────────────────────────────────────────────

export class SubscriptionVerifierError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SubscriptionVerifierError';
  }
}

// ─── Internal account data shape ─────────────────────────────────────────────

/** Raw deserialized subscription PDA account data (v1 schema).
 *  Exported for phase 05 (live on-chain deserialization). */
export interface SubscriptionAccountData {
  wallet: string; // base58 pubkey
  plan: SubscriptionPlan;
  startTime: number; // Unix seconds
  expiryTime: number; // Unix seconds; 0 = no expiry
  paymentMint: string; // base58 pubkey
  paymentAmount: bigint; // USDC base units (6 decimals)
  version: number; // must be 1
  bump: number;
}

// ─── Entitlement proof (wallet-bound, HMAC-signed, TTL 5 min) ─────────────────

export interface EntitlementResult {
  plan: AiPlan;
  expiryTs: number; // Unix timestamp seconds
  isActive: boolean;
  source: 'onchain' | 'fallback_free';
  verifiedAt: number; // Unix timestamp seconds
}

export interface VerifiedEntitlement extends EntitlementResult {
  /** Wallet this proof was issued to — the single source of truth for identity. */
  sub: string;
}

const PROOF_TTL_SECONDS = 300; // 5 minutes
const PROOF_AUDIENCE = 'gemhunter-mcp';
const SOLANA_ADDRESS_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
const PLAN_ID_TO_AI_PLAN: Record<number, AiPlan> = {
  0: 'free',
  1: 'starter',
  2: 'pro',
  3: 'elite',
};

/** Get HMAC secret — server-only, never NEXT_PUBLIC_ */
function getSecret(): string {
  const secret = process.env.SUBSCRIPTION_VERIFIER_SECRET;
  if (!secret) throw new Error('SUBSCRIPTION_VERIFIER_SECRET is not set');
  return secret;
}

/** Constant-time comparison of two ASCII strings of known equal length. */
function safeEqualStr(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf-8');
  const bufB = Buffer.from(b, 'utf-8');
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

/**
 * Verify wallet entitlement via Solana RPC (or mock mode).
 * Returns fallback_free on any error or when program is placeholder.
 */
export async function verifyEntitlement(
  walletAddress: string,
  connection: Connection,
): Promise<EntitlementResult> {
  const now = Math.floor(Date.now() / 1000);

  // ── Dev mock: MOCK_WALLET_PLAN_MAP overrides plan per wallet ──────────────
  // Only active when NODE_ENV !== 'production' AND MOCK_SUBSCRIPTION_PROGRAM_ID is set.
  const isMockMode =
    process.env.NODE_ENV !== 'production' &&
    Boolean(process.env.MOCK_SUBSCRIPTION_PROGRAM_ID);

  if (isMockMode) {
    const mapStr = process.env.MOCK_WALLET_PLAN_MAP;
    if (mapStr) {
      try {
        const planMap = JSON.parse(mapStr) as Record<string, unknown>;
        const rawPlan = planMap[walletAddress];
        const validPlans: AiPlan[] = ['free', 'starter', 'pro', 'elite'];
        const plan: AiPlan =
          typeof rawPlan === 'string' && (validPlans as string[]).includes(rawPlan)
            ? (rawPlan as AiPlan)
            : 'free';
        const periodDays =
          plan === 'starter' ? 7 : plan === 'pro' || plan === 'elite' ? 30 : 0;
        const expiryTs = periodDays > 0 ? now + periodDays * 24 * 60 * 60 : 0;
        return {
          plan,
          expiryTs,
          isActive: true,
          source: 'fallback_free',
          verifiedAt: now,
        };
      } catch {
        // malformed JSON — fall through to normal flow
      }
    }
  }

  try {
    const programIdStr =
      process.env.MOCK_SUBSCRIPTION_PROGRAM_ID ?? 'GemHunterSubXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX';

    // If placeholder, skip RPC and return fallback
    let programPubkey: PublicKey;
    try {
      programPubkey = new PublicKey(programIdStr);
    } catch {
      return {
        plan: 'free',
        expiryTs: 0,
        isActive: true,
        source: 'fallback_free',
        verifiedAt: now,
      };
    }

    // A placeholder string that isn't a valid base58 pubkey will have been
    // caught above. But the spec also says: if it IS a placeholder value
    // (the well-known sentinel), return fallback_free without RPC.
    const PLACEHOLDER = 'GemHunterSubXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX';
    if (programIdStr === PLACEHOLDER) {
      return {
        plan: 'free',
        expiryTs: 0,
        isActive: true,
        source: 'fallback_free',
        verifiedAt: now,
      };
    }

    const walletPubkey = new PublicKey(walletAddress);
    const [pdaAddress] = PublicKey.findProgramAddressSync(
      [Buffer.from('subscription'), walletPubkey.toBuffer()],
      programPubkey,
    );

    const accountInfo = await connection.getAccountInfo(pdaAddress);
    if (!accountInfo?.data) {
      return {
        plan: 'free',
        expiryTs: 0,
        isActive: true,
        source: 'fallback_free',
        verifiedAt: now,
      };
    }

    // Verify account is owned by our program
    if (!accountInfo.owner.equals(programPubkey)) {
      return {
        plan: 'free',
        expiryTs: 0,
        isActive: true,
        source: 'fallback_free',
        verifiedAt: now,
      };
    }

    // Minimum expected size: 8 (discriminator) + 32 + 1 + 8 + 8 + 32 + 8 + 8
    const MIN_SIZE = 8 + 32 + 1 + 8 + 8 + 32 + 8 + 8;
    const data = accountInfo.data;
    if (data.length < MIN_SIZE) {
      return {
        plan: 'free',
        expiryTs: 0,
        isActive: true,
        source: 'fallback_free',
        verifiedAt: now,
      };
    }

    // Parse: skip 8-byte Anchor discriminator
    let offset = 8;
    // wallet: 32 bytes (skip — not needed here)
    offset += 32;
    // planId: 1 byte
    const planId = data[offset];
    offset += 1;
    // startTs: 8 bytes i64 LE (skip)
    offset += 8;
    // expiryTs: 8 bytes i64 LE
    const expiryTsBigInt = data.readBigInt64LE(offset);
    const expiryTs = Number(expiryTsBigInt);
    offset += 8;
    // paymentMint: 32 bytes
    const paymentMintPubkey = new PublicKey(data.slice(offset, offset + 32));

    // Validate planId range
    const plan: AiPlan = PLAN_ID_TO_AI_PLAN[planId] ?? 'free';

    // Validate paymentMint == USDC mint (for paid plans)
    if (planId > 0 && paymentMintPubkey.toBase58() !== USDC_MINT) {
      return {
        plan: 'free',
        expiryTs: 0,
        isActive: true,
        source: 'fallback_free',
        verifiedAt: now,
      };
    }

    const isActive = planId === 0 ? true : expiryTs > now;

    return {
      plan,
      expiryTs: planId === 0 ? 0 : expiryTs,
      isActive,
      source: 'onchain',
      verifiedAt: now,
    };
  } catch {
    return { plan: 'free', expiryTs: 0, isActive: true, source: 'fallback_free', verifiedAt: now };
  }
}

/**
 * Create a short-lived HMAC-signed entitlement proof bound to a wallet.
 * Only the session route (after Ed25519 wallet-signature verification) may
 * call this — never from a request that only *claims* a wallet address.
 */
export function createEntitlementProof(result: EntitlementResult, sub: string): string {
  if (!SOLANA_ADDRESS_RE.test(sub)) {
    throw new Error('Proof subject must be a valid base58 wallet address');
  }
  const secret = getSecret();
  const iat = Math.floor(Date.now() / 1000);
  const payload = JSON.stringify({
    sub,
    aud: PROOF_AUDIENCE,
    plan: result.plan,
    expiryTs: result.expiryTs,
    isActive: result.isActive,
    source: result.source,
    verifiedAt: result.verifiedAt,
    iat,
    exp: iat + PROOF_TTL_SECONDS,
  });
  const encoded = Buffer.from(payload).toString('base64url');
  const sig = createHmac('sha256', secret).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

/** Verify and decode a wallet-bound entitlement proof. Returns null if invalid or expired. */
export function verifyProof(proof: string): VerifiedEntitlement | null {
  try {
    const secret = getSecret();
    const dotIndex = proof.lastIndexOf('.');
    if (dotIndex < 0) return null;
    const encoded = proof.slice(0, dotIndex);
    const sig = proof.slice(dotIndex + 1);

    // Constant-time HMAC comparison (GH-S10)
    const expectedSig = createHmac('sha256', secret).update(encoded).digest('base64url');
    const sigBuf = Buffer.from(sig, 'utf-8');
    const expectedBuf = Buffer.from(expectedSig, 'utf-8');
    if (sigBuf.length !== expectedBuf.length || !timingSafeEqual(sigBuf, expectedBuf)) {
      return null;
    }

    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf-8')) as Record<
      string,
      unknown
    >;

    if (typeof payload.sub !== 'string' || !SOLANA_ADDRESS_RE.test(payload.sub)) return null;
    if (typeof payload.aud !== 'string' || !safeEqualStr(payload.aud, PROOF_AUDIENCE)) return null;
    if (typeof payload.exp !== 'number') return null;
    const now = Math.floor(Date.now() / 1000);
    if (payload.exp <= now) return null;

    return {
      sub: payload.sub,
      plan: payload.plan as AiPlan,
      expiryTs: payload.expiryTs as number,
      isActive: payload.isActive as boolean,
      source: payload.source as 'onchain' | 'fallback_free',
      verifiedAt: payload.verifiedAt as number,
    };
  } catch {
    return null;
  }
}

// ─── SubscriptionVerifier class (backward-compatible) ────────────────────────

const PLAN_BYTE_TO_PLAN: Record<number, SubscriptionPlan> = {
  0: 'free',
  1: 'starter',
  2: 'pro',
  3: 'elite',
};

/**
 * Account layout (no Anchor discriminator, used by _parseAccountData):
 *
 * offset  0: wallet pubkey          32 bytes
 * offset 32: plan u8                 1 byte
 * offset 33: start_time i64          8 bytes
 * offset 41: expiry_time i64         8 bytes
 * offset 49: payment_mint pubkey    32 bytes
 * offset 81: payment_amount u64      8 bytes
 * offset 89: version u8              1 byte
 * offset 90: bump u8                 1 byte
 * Total: 91 bytes (padded to 105 for future fields)
 */
const ACCOUNT_MIN_SIZE = 91;

export class SubscriptionVerifier {
  private cache: Map<string, { entitlement: SubscriptionEntitlement; cachedAt: number }>;
  private readonly cacheTtlMs: number;
  private readonly rpcEndpoint: string;
  private readonly programId: string;
  private readonly verifierSecret: string; // reserved for Phase 07 HMAC signing
  private readonly mockMode: boolean;

  constructor(opts?: { cacheTtlMs?: number; rpcEndpoint?: string; programId?: string }) {
    this.cache = new Map();
    this.cacheTtlMs = opts?.cacheTtlMs ?? 60_000;
    this.rpcEndpoint =
      opts?.rpcEndpoint ?? (process.env.SOLANA_RPC_URL || 'https://api.mainnet-beta.solana.com');
    this.programId =
      opts?.programId ??
      (process.env.SUBSCRIPTION_PROGRAM_ID || process.env.MOCK_SUBSCRIPTION_PROGRAM_ID || '');
    this.verifierSecret = process.env.SUBSCRIPTION_VERIFIER_SECRET ?? '';
    this.mockMode =
      Boolean(process.env.MOCK_SUBSCRIPTION_PROGRAM_ID) && process.env.NODE_ENV !== 'production';
  }

  async verify(wallet: string, chain: ChainId): Promise<SubscriptionEntitlement> {
    // Reject non-Solana chains gracefully
    if (!chain.startsWith('solana:')) {
      return this._fallbackFree(wallet, chain);
    }

    // Empty wallet → free tier (robust fallback)
    if (!wallet || wallet.trim() === '') {
      return this._fallbackFree(wallet, chain);
    }

    const cacheKey = `${chain}:${wallet}`;
    if (this.cacheTtlMs > 0) {
      const cached = this.cache.get(cacheKey);
      if (cached && Date.now() - cached.cachedAt < this.cacheTtlMs) {
        return cached.entitlement;
      }
    }

    let entitlement: SubscriptionEntitlement;

    if (this.mockMode) {
      entitlement = await this._verifyMock(wallet, chain);
    } else {
      entitlement = await this._verifyOnChain(wallet);
      // Keep chain field consistent
      entitlement = { ...entitlement, chain };
    }

    this.cache.set(cacheKey, { entitlement, cachedAt: Date.now() });
    return entitlement;
  }

  invalidate(wallet: string, chain: ChainId): void {
    this.cache.delete(`${chain}:${wallet}`);
  }

  clearCache(): void {
    this.cache.clear();
  }

  private async _verifyOnChain(wallet: string): Promise<SubscriptionEntitlement> {
    const chain = CHAIN_IDS.SOLANA_MAINNET;
    try {
      if (!this.programId) {
        return this._fallbackFree(wallet, chain);
      }

      let programPubkey: PublicKey;
      try {
        programPubkey = new PublicKey(this.programId);
      } catch {
        return this._fallbackFree(wallet, chain);
      }

      let walletPubkey: PublicKey;
      try {
        walletPubkey = new PublicKey(wallet);
      } catch {
        return this._fallbackFree(wallet, chain);
      }

      const connection = new Connection(this.rpcEndpoint, 'confirmed');
      const [pdaAddress] = PublicKey.findProgramAddressSync(
        [Buffer.from('subscription'), walletPubkey.toBuffer()],
        programPubkey,
      );

      const accountInfo = await connection.getAccountInfo(pdaAddress);
      if (!accountInfo?.data) {
        return this._fallbackFree(wallet, chain, true);
      }

      if (!accountInfo.owner.equals(programPubkey)) {
        return this._fallbackFree(wallet, chain, true);
      }

      return this._parseAccountData(accountInfo.data, wallet, chain);
    } catch {
      // RPC error → return free tier with verified: false
      return this._fallbackFree(wallet, chain, false);
    }
  }

  private async _verifyMock(wallet: string, chain: ChainId): Promise<SubscriptionEntitlement> {
    const mapStr = process.env.MOCK_WALLET_PLAN_MAP;
    if (!mapStr) {
      return this._fallbackFree(wallet, chain, true);
    }

    let planMap: unknown;
    try {
      planMap = JSON.parse(mapStr);
    } catch {
      return this._fallbackFree(wallet, chain, true);
    }

    if (typeof planMap !== 'object' || planMap === null) {
      return this._fallbackFree(wallet, chain, true);
    }

    const record = planMap as Record<string, unknown>;
    const rawPlan = record[wallet];

    const validPlans: SubscriptionPlan[] = ['free', 'starter', 'pro', 'elite'];
    const plan: SubscriptionPlan =
      typeof rawPlan === 'string' && (validPlans as string[]).includes(rawPlan)
        ? (rawPlan as SubscriptionPlan)
        : 'free';

    // Starter: 7 days; Pro/Elite: 30 days; free: no expiry
    const periodDays = plan === 'starter' ? 7 : plan === 'pro' || plan === 'elite' ? 30 : 0;
    const expiresAt = periodDays > 0 ? Date.now() + periodDays * 24 * 60 * 60 * 1000 : 0;

    return {
      wallet,
      chain,
      plan,
      expiresAt,
      verified: true,
      verifiedAt: Date.now(),
    };
  }

  private _parseAccountData(
    data: Uint8Array,
    wallet: string,
    chain: ChainId,
  ): SubscriptionEntitlement {
    if (data.length < ACCOUNT_MIN_SIZE) {
      throw new SubscriptionVerifierError('Account data too short');
    }

    const view = new DataView(data.buffer, data.byteOffset, data.byteLength);

    // offset 0: wallet pubkey (32 bytes) — skip
    // offset 32: plan u8
    const planByte = view.getUint8(32);
    // offset 33: start_time i64 (skip)
    // offset 41: expiry_time i64
    const expiryTimeSecs = Number(view.getBigInt64(41, true));
    // offset 49: payment_mint pubkey (32 bytes)
    const paymentMintBytes = data.slice(49, 81);
    const paymentMint = new PublicKey(paymentMintBytes).toBase58();
    // offset 81: payment_amount u64 (skip for plan derivation)
    // offset 89: version u8
    const version = view.getUint8(89);

    if (version !== 1) {
      throw new SubscriptionVerifierError('Unknown account version');
    }

    if (paymentMint !== USDC_MINT && planByte !== 0) {
      throw new SubscriptionVerifierError('Unexpected payment mint');
    }

    const plan: SubscriptionPlan = PLAN_BYTE_TO_PLAN[planByte] ?? 'free';
    const now = Date.now();

    // Expiry check: expiryTime > 0 && expiryTime < now/1000 → expired → free tier
    if (expiryTimeSecs > 0 && expiryTimeSecs < now / 1000) {
      return {
        wallet,
        chain,
        plan: 'free',
        expiresAt: 0,
        verified: true,
        verifiedAt: now,
      };
    }

    return {
      wallet,
      chain,
      plan,
      expiresAt: expiryTimeSecs > 0 ? expiryTimeSecs * 1000 : 0,
      verified: true,
      verifiedAt: now,
    };
  }

  private _fallbackFree(wallet: string, chain: ChainId, verified = false): SubscriptionEntitlement {
    return {
      wallet,
      chain,
      plan: 'free',
      expiresAt: 0,
      verified,
      verifiedAt: Date.now(),
    };
  }
}

/** Singleton verifier instance. */
export const subscriptionVerifier = new SubscriptionVerifier();
