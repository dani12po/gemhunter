import { describe, it, expect } from 'vitest';
import { mapSolanaError, SOLANA_ERROR_CODES } from '../errors/solana';

describe('mapSolanaError', () => {
  // ─── Insufficient balance ──────────────────────────────────────────────────

  it('maps code 0x1 to insufficient balance', () => {
    const err = { code: 0x1, message: 'custom error 0x1' };
    expect(mapSolanaError(err)).toMatch(/insufficient balance/i);
  });

  it('maps message containing "insufficient funds" to insufficient balance', () => {
    expect(mapSolanaError(new Error('insufficient funds for transaction'))).toMatch(
      /insufficient balance/i,
    );
  });

  it('maps message containing "0x1" to insufficient balance', () => {
    expect(mapSolanaError(new Error('Transaction simulation failed: Error Code: 0x1'))).toMatch(
      /insufficient balance/i,
    );
  });

  // ─── Slippage ──────────────────────────────────────────────────────────────

  it('maps slippage message to slippage exceeded', () => {
    expect(mapSolanaError(new Error('slippage tolerance exceeded'))).toMatch(/slippage/i);
  });

  it('maps message containing "0x1771" to slippage exceeded', () => {
    expect(mapSolanaError(new Error('error 0x1771'))).toMatch(/slippage/i);
  });

  it('maps Raydium code 6000 to slippage exceeded', () => {
    const err = { code: SOLANA_ERROR_CODES.RAYDIUM_SLIPPAGE, message: 'SlippageExceeded' };
    expect(mapSolanaError(err)).toMatch(/slippage/i);
  });

  it('maps message "amountOutBelowMinimum" to slippage exceeded', () => {
    expect(mapSolanaError(new Error('amountOutBelowMinimum'))).toMatch(/slippage/i);
  });

  // ─── Transaction expired / blockhash ──────────────────────────────────────

  it('maps "blockhash not found" to transaction expired', () => {
    expect(mapSolanaError(new Error('BlockhashNotFound'))).toMatch(/expired/i);
  });

  it('maps "blockheight exceeded" to transaction expired', () => {
    expect(mapSolanaError(new Error('TransactionExpiredBlockheightExceededError'))).toMatch(
      /expired/i,
    );
  });

  it('maps "transaction expired" message to transaction expired', () => {
    expect(mapSolanaError(new Error('transaction expired'))).toMatch(/expired/i);
  });

  // ─── User rejection ───────────────────────────────────────────────────────

  it('maps "user rejected" to transaction cancelled', () => {
    expect(mapSolanaError(new Error('User rejected the request'))).toMatch(/cancelled/i);
  });

  it('maps "WalletSignTransactionError" to transaction cancelled', () => {
    expect(mapSolanaError(new Error('WalletSignTransactionError: user denied'))).toMatch(
      /cancelled/i,
    );
  });

  // ─── Raydium 6001 ─────────────────────────────────────────────────────────

  it('maps Raydium code 6001 to amount too small', () => {
    const err = { code: SOLANA_ERROR_CODES.RAYDIUM_ZERO_AMOUNT, message: 'ZeroAmount' };
    expect(mapSolanaError(err)).toMatch(/too small/i);
  });

  // ─── Fallback truncation ──────────────────────────────────────────────────

  it('falls back to raw message for unknown errors', () => {
    const result = mapSolanaError(new Error('some completely unknown error'));
    expect(result).toBe('some completely unknown error');
  });

  it('truncates long unknown messages to 80 chars + ellipsis', () => {
    const longMsg = 'A'.repeat(100);
    const result = mapSolanaError(new Error(longMsg));
    // 80 chars of content + 1 ellipsis character
    expect(result.length).toBeLessThanOrEqual(81);
    expect(result.endsWith('…')).toBe(true);
  });

  it('does not truncate messages that are exactly 80 chars', () => {
    const exactMsg = 'B'.repeat(80);
    const result = mapSolanaError(new Error(exactMsg));
    expect(result).toBe(exactMsg);
    expect(result.endsWith('…')).toBe(false);
  });

  it('handles string errors', () => {
    const result = mapSolanaError('insufficient lamports');
    expect(result).toMatch(/insufficient balance/i);
  });

  it('handles null/undefined gracefully', () => {
    expect(() => mapSolanaError(null)).not.toThrow();
    expect(() => mapSolanaError(undefined)).not.toThrow();
  });

  it('handles plain objects with no message', () => {
    const result = mapSolanaError({ status: 500 });
    expect(typeof result).toBe('string');
    expect(result.length).toBeGreaterThan(0);
  });

  // ─── InstructionError wrapper (web3.js style) ─────────────────────────────

  it('extracts code from InstructionError wrapper for 0x1', () => {
    const err = {
      message: 'Transaction simulation failed',
      InstructionError: [0, { Custom: 1 }],
    };
    expect(mapSolanaError(err)).toMatch(/insufficient balance/i);
  });
});

describe('SOLANA_ERROR_CODES', () => {
  it('exports expected numeric constants', () => {
    expect(SOLANA_ERROR_CODES.INSUFFICIENT_FUNDS).toBe(1);
    expect(SOLANA_ERROR_CODES.RAYDIUM_SLIPPAGE).toBe(6000);
    expect(SOLANA_ERROR_CODES.RAYDIUM_ZERO_AMOUNT).toBe(6001);
  });
});
