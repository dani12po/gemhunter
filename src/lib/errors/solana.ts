/**
 * Maps Solana / Anchor / Raydium error codes and messages to English user strings.
 * No display-layer concerns here — callers handle toast/banner rendering.
 */

// ─── Known error code constants ───────────────────────────────────────────────

export const SOLANA_ERROR_CODES = {
  INSUFFICIENT_FUNDS: 0x1,
  INVALID_ACCOUNT_DATA: 0x4,
  SLIPPAGE_TOLERANCE_EXCEEDED: 0x1771, // Jupiter / common slippage code
  BLOCKHASH_NOT_FOUND: 'BlockhashNotFound',
  TRANSACTION_EXPIRED: 'TransactionExpiredBlockheightExceededError',
  USER_REJECTED: 'WalletSignTransactionError',
  RAYDIUM_SLIPPAGE: 6000,
  RAYDIUM_ZERO_AMOUNT: 6001,
} as const;

// ─── Helpers ──────────────────────────────────────────────────────────────────

function extractMessage(err: unknown): string {
  if (err instanceof Error) return err.message;
  if (typeof err === 'string') return err;
  if (err && typeof err === 'object' && 'message' in err) {
    return String((err as { message: unknown }).message);
  }
  return String(err);
}

function extractCode(err: unknown): number | undefined {
  if (err && typeof err === 'object') {
    const obj = err as Record<string, unknown>;
    // Anchor errors carry a numeric `code` field
    if (typeof obj.code === 'number') return obj.code;
    // Web3.js InstructionError wraps as { InstructionError: [index, { Custom: code }] }
    if (Array.isArray(obj.InstructionError)) {
      const inner = obj.InstructionError[1];
      if (inner && typeof inner === 'object' && typeof (inner as Record<string, unknown>).Custom === 'number') {
        return (inner as { Custom: number }).Custom;
      }
    }
  }
  return undefined;
}

// ─── Main mapper ──────────────────────────────────────────────────────────────

/**
 * Maps any Solana-related error to a short, user-friendly English string.
 * Falls back to a truncated version of the raw message (max 80 chars).
 */
export function mapSolanaError(err: unknown): string {
  const msg = extractMessage(err).toLowerCase();
  const code = extractCode(err);

  // Numeric code checks first (most precise)
  if (code === SOLANA_ERROR_CODES.INSUFFICIENT_FUNDS || code === 0x1) {
    return 'Insufficient balance to complete this transaction.';
  }
  if (code === SOLANA_ERROR_CODES.RAYDIUM_SLIPPAGE) {
    return 'Slippage tolerance exceeded. Try increasing slippage or reducing trade size.';
  }
  if (code === SOLANA_ERROR_CODES.RAYDIUM_ZERO_AMOUNT) {
    return 'Trade amount is too small. Enter a larger amount.';
  }

  // Message-based checks
  // Check more specific hex codes first to avoid false matches (0x1771 contains 0x1)
  if (
    msg.includes('slippage') ||
    msg.includes('0x1771') ||
    msg.includes('price impact') ||
    msg.includes('amountoutbelowminimum') ||
    msg.includes('amount out below minimum')
  ) {
    return 'Slippage tolerance exceeded. Try increasing slippage or reducing trade size.';
  }

  if (
    msg.includes('insufficient funds') ||
    msg.includes('insufficient lamports') ||
    msg.includes('insufficient balance') ||
    // Match ' 0x1' or '=0x1' or similar but not '0x1771' (already checked above)
    /\b0x1\b/.test(msg)
  ) {
    return 'Insufficient balance to complete this transaction.';
  }

  if (
    msg.includes('blockhash not found') ||
    msg.includes('blockhash') ||
    msg.includes('blockheight exceeded') ||
    msg.includes('transaction expired') ||
    msg.includes('transactionexpiredblockhei')
  ) {
    return 'Transaction expired. Please try again.';
  }

  if (
    msg.includes('user rejected') ||
    msg.includes('user denied') ||
    msg.includes('rejected the request') ||
    msg.includes('walletsigntransactionerror') ||
    msg.includes('transaction was not confirmed')
  ) {
    return 'Transaction cancelled.';
  }

  if (msg.includes('6000') || msg.includes('raydium') && msg.includes('slippage')) {
    return 'Slippage tolerance exceeded. Try increasing slippage or reducing trade size.';
  }

  if (msg.includes('6001')) {
    return 'Trade amount is too small. Enter a larger amount.';
  }

  if (msg.includes('simulation failed') || msg.includes('simulate')) {
    return 'Transaction simulation failed. Check your balance and try again.';
  }

  if (msg.includes('network') || msg.includes('failed to fetch') || msg.includes('timeout')) {
    return 'Network error. Check your connection and try again.';
  }

  // Fallback: truncate the raw message to keep it readable
  const raw = extractMessage(err);
  return raw.length > 80 ? `${raw.slice(0, 80)}…` : raw;
}
