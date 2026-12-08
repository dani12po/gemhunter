// MCP handler: swap namespace
// Handles: swap.get_quote, swap.simulate, swap.prepare_transaction
//
// SECURITY INVARIANT: No function in this module may sign a transaction,
// hold a private key, or broadcast. The txBase64 returned by buildSwap()
// is always '' by design (Jupiter architecture — user must sign via wallet).

import { randomUUID } from 'crypto';
import type { McpRequest, McpResponse } from '../types';
import { getSolanaAdapter } from '../../chain/solana';
import { assetId, CHAIN_IDS } from '../../chain/types';

const SOLANA_ADDRESS_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

function invalidParams(tool: McpRequest['tool'], message: string): McpResponse {
  return {
    tool,
    success: false,
    error: { code: 'INVALID_PARAMS', message },
    metadata: { requestId: randomUUID(), timestamp: Date.now() },
  };
}

export async function handleSwap(req: McpRequest): Promise<McpResponse> {
  const requestId = randomUUID();
  const adapter = getSolanaAdapter('mainnet-beta');

  // ── swap.get_quote ─────────────────────────────────────────────────────────
  if (req.tool === 'swap.get_quote') {
    const { inputMint, outputMint, inputAmountRaw, slippageBps } = req.params;

    if (typeof inputMint !== 'string' || !SOLANA_ADDRESS_RE.test(inputMint)) {
      return invalidParams(req.tool, 'params.inputMint must be a valid Solana base58 address');
    }
    if (typeof outputMint !== 'string' || !SOLANA_ADDRESS_RE.test(outputMint)) {
      return invalidParams(req.tool, 'params.outputMint must be a valid Solana base58 address');
    }
    if (typeof inputAmountRaw !== 'string' || !/^\d+$/.test(inputAmountRaw)) {
      return invalidParams(req.tool, 'params.inputAmountRaw must be a positive integer string');
    }
    if (typeof slippageBps !== 'number' || slippageBps < 0 || slippageBps > 5000) {
      return invalidParams(req.tool, 'params.slippageBps must be a number between 0 and 5000');
    }

    try {
      const { quote } = await adapter.buildSwap({
        inputAsset: assetId(CHAIN_IDS.SOLANA_MAINNET, inputMint),
        outputAsset: assetId(CHAIN_IDS.SOLANA_MAINNET, outputMint),
        inputAmountRaw,
        slippageBps,
        walletAddress: req.walletAddress,
      });

      return {
        tool: req.tool,
        success: true,
        data: { quote },
        metadata: {
          requestId,
          timestamp: Date.now(),
          provenance: 'jupiter',
          chain: CHAIN_IDS.SOLANA_MAINNET,
        },
      };
    } catch (e) {
      return {
        tool: req.tool,
        success: false,
        error: {
          code: 'UPSTREAM_ERROR',
          message: e instanceof Error ? e.message : 'buildSwap failed',
        },
        metadata: { requestId, timestamp: Date.now() },
      };
    }
  }

  // ── swap.simulate ──────────────────────────────────────────────────────────
  if (req.tool === 'swap.simulate') {
    const txBase64 = req.params.txBase64;
    if (typeof txBase64 !== 'string' || txBase64 === '') {
      return invalidParams(req.tool, 'params.txBase64 must be a non-empty base64 string');
    }

    try {
      const preview = await adapter.simulateTransaction(txBase64);

      return {
        tool: req.tool,
        success: true,
        data: {
          ...preview,
          requiresUserSignature: true,
          warning: 'Transaction has not been signed or broadcast. Present to user for review.',
        },
        metadata: {
          requestId,
          timestamp: Date.now(),
          provenance: 'solana-rpc',
          chain: CHAIN_IDS.SOLANA_MAINNET,
        },
      };
    } catch (e) {
      return {
        tool: req.tool,
        success: false,
        error: {
          code: 'UPSTREAM_ERROR',
          message: e instanceof Error ? e.message : 'simulateTransaction failed',
        },
        metadata: { requestId, timestamp: Date.now() },
      };
    }
  }

  // ── swap.prepare_transaction ───────────────────────────────────────────────
  if (req.tool === 'swap.prepare_transaction') {
    const { inputMint, outputMint, inputAmountRaw, slippageBps, walletAddress } = req.params;

    if (typeof inputMint !== 'string' || !SOLANA_ADDRESS_RE.test(inputMint)) {
      return invalidParams(req.tool, 'params.inputMint must be a valid Solana base58 address');
    }
    if (typeof outputMint !== 'string' || !SOLANA_ADDRESS_RE.test(outputMint)) {
      return invalidParams(req.tool, 'params.outputMint must be a valid Solana base58 address');
    }
    if (typeof inputAmountRaw !== 'string' || !/^\d+$/.test(inputAmountRaw)) {
      return invalidParams(req.tool, 'params.inputAmountRaw must be a positive integer string');
    }
    if (typeof slippageBps !== 'number' || slippageBps < 0 || slippageBps > 5000) {
      return invalidParams(req.tool, 'params.slippageBps must be a number between 0 and 5000');
    }
    const effectiveWallet =
      typeof walletAddress === 'string' && SOLANA_ADDRESS_RE.test(walletAddress)
        ? walletAddress
        : req.walletAddress;

    try {
      // txBase64 is ALWAYS hardcoded to '' regardless of adapter output —
      // Jupiter requires user wallet signing; the server must never hold
      // or forward a constructed transaction payload to prevent autonomous signing.
      const { quote } = await adapter.buildSwap({
        inputAsset: assetId(CHAIN_IDS.SOLANA_MAINNET, inputMint),
        outputAsset: assetId(CHAIN_IDS.SOLANA_MAINNET, outputMint),
        inputAmountRaw,
        slippageBps,
        walletAddress: effectiveWallet,
      });

      return {
        tool: req.tool,
        success: true,
        data: {
          quote,
          txBase64: '', // Always empty — user must build/sign via their own wallet
          requiresUserSignature: true,
          warning:
            'Transaction has not been signed or broadcast. The server never signs transactions. ' +
            'User must sign using their wallet.',
          instructions:
            'User must sign this transaction using their wallet. The server will never sign transactions.',
        },
        metadata: {
          requestId,
          timestamp: Date.now(),
          provenance: 'jupiter',
          chain: CHAIN_IDS.SOLANA_MAINNET,
        },
      };
    } catch (e) {
      return {
        tool: req.tool,
        success: false,
        error: {
          code: 'UPSTREAM_ERROR',
          message: e instanceof Error ? e.message : 'buildSwap failed',
        },
        metadata: { requestId, timestamp: Date.now() },
      };
    }
  }

  return {
    tool: req.tool,
    success: false,
    error: { code: 'TOOL_NOT_FOUND', message: `Unknown swap tool: ${req.tool}` },
    metadata: { requestId, timestamp: Date.now() },
  };
}
