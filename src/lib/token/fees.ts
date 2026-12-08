/**
 * Transparent fee breakdown for token creation (T3).
 * Pure and unit-tested — the Review step renders these numbers verbatim.
 *
 * Fee components (SOL), matching the on-chain charge in the create flow:
 *  - base:     0.1 SOL once the core fields are present
 *  - optional: 0.01 SOL per optional metadata field (description, logo,
 *              website, twitter, telegram)
 *  - security: 0.01 SOL per security option (revoke mint, revoke freeze,
 *              immutable metadata)
 */

export interface CreateTokenOptions {
  revokeMint: boolean;
  revokeFreeze: boolean;
  makeImmutable: boolean;
}

export interface CreateTokenFeeInput {
  hasCoreFields: boolean;
  hasDescription: boolean;
  hasLogo: boolean;
  hasWebsite: boolean;
  hasTwitter: boolean;
  hasTelegram: boolean;
  options: CreateTokenOptions;
}

export interface CreateTokenFees {
  base: number;
  optional: number;
  security: number;
  total: number;
}

const BASE_FEE = 0.1;
const OPTIONAL_FIELD_FEE = 0.01;
const SECURITY_OPTION_FEE = 0.01;

export function calculateTokenFees(input: CreateTokenFeeInput): CreateTokenFees {
  const base = input.hasCoreFields ? BASE_FEE : 0;

  let optional = 0;
  if (input.hasDescription) optional += OPTIONAL_FIELD_FEE;
  if (input.hasLogo) optional += OPTIONAL_FIELD_FEE;
  if (input.hasWebsite) optional += OPTIONAL_FIELD_FEE;
  if (input.hasTwitter) optional += OPTIONAL_FIELD_FEE;
  if (input.hasTelegram) optional += OPTIONAL_FIELD_FEE;

  const security =
    (input.options.revokeMint ? SECURITY_OPTION_FEE : 0) +
    (input.options.revokeFreeze ? SECURITY_OPTION_FEE : 0) +
    (input.options.makeImmutable ? SECURITY_OPTION_FEE : 0);

  const total = base + optional + security;
  // Round to 2 decimals to avoid float artefacts like 0.14000000000000001
  return { base, optional, security, total: Math.round(total * 100) / 100 };
}

/** Platform fee in lamports for the on-chain transfer. */
export function platformFeeLamports(totalFeeSol: number): bigint {
  return BigInt(Math.floor(Math.round(totalFeeSol * 100) / 100 * 1_000_000_000));
}
