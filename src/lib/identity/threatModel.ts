/**
 * @fileoverview Wallet Linking Threat Model — GEM HUNTER Identity
 *
 * This file documents the security threat model for the wallet link/unlink
 * flow. It is NOT runtime code — there are no exported functions or values.
 * Its purpose is to live near the implementation so security reasoning stays
 * co-located with the code it describes.
 *
 * Last reviewed: 2026-12-09 (Phase 07)
 * Status: Draft — not yet reviewed by external security auditor
 *
 * ═══════════════════════════════════════════════════════════════════════════
 * ASSETS
 * ═══════════════════════════════════════════════════════════════════════════
 *
 * 1. GEM HUNTER identity (UUID + linked wallets)
 *    Value: controls access to paid subscription and global quota
 *
 * 2. Linked wallet set
 *    Value: determines which wallets share membership and quota
 *
 * 3. Session tokens (HMAC-signed entitlement proofs)
 *    Value: grant API access; compromise allows impersonation until expiry
 *
 * ═══════════════════════════════════════════════════════════════════════════
 * THREATS
 * ═══════════════════════════════════════════════════════════════════════════
 *
 * ───────────────────────────────────────────────────────────────────────────
 * ATTACK: Sybil — link many wallets to many identities to inflate quota
 * ───────────────────────────────────────────────────────────────────────────
 *
 * Scenario:
 *   An adversary creates N identities, each with a fresh wallet, to get N×
 *   the free-tier quota (3 AI calls/day × N).
 *
 * Mitigation:
 *   1. Enforce a 1-to-1 constraint: one wallet address can be linked to at
 *      most one GEM HUNTER identity. If wallet W is already linked to identity
 *      I1, the link request to identity I2 is rejected with
 *      ERR_WALLET_ALREADY_LINKED.
 *   2. Rate-limit identity creation per IP and per wallet (see rateLimit.ts).
 *   3. Free-tier quota enforcement remains best-effort (ADR-006); strict
 *      enforcement activates only for paid plans (Intro/Pro/Premium) using
 *      the canonical on-chain ledger (ADR-010).
 *
 * Residual risk:
 *   An adversary controlling many wallets can still create many identities.
 *   This is an inherent property of permissionless chains. Rate limiting and
 *   eventual on-chain quota reduce the incentive.
 *
 * ───────────────────────────────────────────────────────────────────────────
 * ATTACK: Challenge replay — reuse a signed challenge to re-link a wallet
 * ───────────────────────────────────────────────────────────────────────────
 *
 * Scenario:
 *   An adversary captures a signed link challenge (e.g. from a network log
 *   or malicious browser extension) and replays it to link the same wallet
 *   to their identity, or re-execute the same link after it was revoked.
 *
 * Mitigation:
 *   1. Nonce (16 random bytes): every challenge has a unique nonce. The server
 *      records consumed nonces and rejects duplicate nonce submissions.
 *      Nonce records expire after 2× the challenge TTL (10 minutes).
 *   2. Expiry (300 seconds): challenges expire 5 minutes after issuance.
 *      Any submission after `expiresAt` is rejected regardless of nonce status.
 *   3. Domain binding: the challenge embeds `domain` and `origin`. The server
 *      validates that the submitting request's Origin header matches.
 *
 * ───────────────────────────────────────────────────────────────────────────
 * ATTACK: MitM — inject a different wallet address into the challenge
 * ───────────────────────────────────────────────────────────────────────────
 *
 * Scenario:
 *   A man-in-the-middle intercepts the challenge issuance and substitutes
 *   a different wallet address, causing the user to sign a challenge that
 *   links the attacker's wallet instead of the user's wallet.
 *
 * Mitigation:
 *   1. The challenge binds `walletId` (namespace:chainId:address). The signed
 *      message presented to the user's wallet UI contains the full walletId.
 *      A vigilant user can inspect the message before signing.
 *   2. The server verifies the Ed25519 / ECDSA signature against the wallet
 *      address in the challenge — not the wallet address in the request body.
 *      Substituting a different wallet in the submission fails signature
 *      verification.
 *   3. TLS enforces origin integrity on the HTTPS channel.
 *
 * ───────────────────────────────────────────────────────────────────────────
 * ATTACK: Stolen session after wallet is linked
 * ───────────────────────────────────────────────────────────────────────────
 *
 * Scenario:
 *   An adversary obtains a valid session token (HMAC-signed entitlement proof)
 *   after a wallet has been successfully linked. They use it to consume quota
 *   or access paid features.
 *
 * Mitigation:
 *   1. Session proofs have a 300-second TTL (see PROOF_TTL_SECONDS in
 *      verifier.ts). Stolen tokens expire quickly.
 *   2. Relinking or unlinking a wallet invalidates all existing session tokens
 *      associated with that wallet. The server increments a generation counter
 *      embedded in new tokens; old-generation tokens are rejected.
 *      (NOTE: generation counter is part of the Phase 07 interface design;
 *       implementation is deferred to Phase 07 implementation once ADR-010
 *       canonical chain is chosen.)
 *   3. Tokens are wallet-bound (`sub` field = wallet address). A token issued
 *      for wallet W cannot be used to impersonate wallet V.
 *
 * ───────────────────────────────────────────────────────────────────────────
 * ATTACK: Identity takeover via social engineering / support
 * ───────────────────────────────────────────────────────────────────────────
 *
 * Scenario:
 *   An adversary contacts support claiming to have lost access to a wallet,
 *   requesting that a new wallet be linked to an existing identity.
 *
 * Mitigation:
 *   1. No manual override — wallet linking always requires a live cryptographic
 *      signature from the wallet being linked. Support cannot bypass this.
 *   2. If a user loses all wallets linked to their identity, they lose access.
 *      This is an inherent trade-off of key-based identity; document clearly.
 *
 * ═══════════════════════════════════════════════════════════════════════════
 * OUT OF SCOPE
 * ═══════════════════════════════════════════════════════════════════════════
 *
 * - Private key compromise: the user is responsible for key management.
 * - Browser extension malware: mitigated by short TTL and domain binding,
 *   but cannot be fully prevented if the browser is compromised.
 * - Social engineering of the user to sign a malicious message: user
 *   education and UI clarity (show full message, prominent warnings) reduce
 *   this risk; it cannot be eliminated.
 */

// This module intentionally exports nothing.
export {};
