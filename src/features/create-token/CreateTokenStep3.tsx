'use client';

import Link from 'next/link';
import { AddressChip, Button, TxLink } from '@/components/ui';
import { DEFAULT_NETWORK, IS_MAINNET } from '@/lib/network/defaults';
import { TRADE_CONTENT as C } from '@/content/trade';
import type { CreateTokenFees } from '@/lib/token/fees';
import type { CreateTokenFormData, CreateTokenSecurityOptions, CreateTokenSuccess } from './types';
import { FeeTable } from './CreateTokenStep2';

export interface Step3Props {
  formData: CreateTokenFormData;
  options: CreateTokenSecurityOptions;
  fees: CreateTokenFees;
  logoPreview: string;
  isLoading: boolean;
  statusMsg: string;
  success: CreateTokenSuccess | null;
  connected: boolean;
  txDisabled: boolean;
  onSubmit: () => void;
  onReset: () => void;
}

export function CreateTokenStep3(props: Step3Props) {
  const { formData, options, fees, isLoading, statusMsg, success, connected, txDisabled } = props;

  if (success) {
    return (
      <div className="flex flex-col gap-4 rounded-xl border border-positive/30 bg-positive/5 p-6">
        <div className="text-center">
          <h2 className="mb-1 text-lg font-bold text-gh-text">{C.createTokenSuccessTitle}</h2>
          <p className="text-sm text-gh-muted">{C.createTokenSuccess}</p>
        </div>

        <div className="flex flex-col gap-2 rounded-lg border border-gh-border bg-gh-bg px-4 py-3">
          <div className="flex items-center justify-between gap-3">
            <span className="text-[10px] font-bold uppercase tracking-wider text-gh-subtle">
              {C.createTokenMintLabel}
            </span>
            <AddressChip address={success.mint} />
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className="text-[10px] font-bold uppercase tracking-wider text-gh-subtle">
              {C.createTokenAtaLabel}
            </span>
            <AddressChip address={success.ata} />
          </div>
        </div>

        <div className="flex items-center justify-center">
          <TxLink signature={success.signature} network={DEFAULT_NETWORK}>
            View creation transaction
          </TxLink>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row">
          <Button asChild variant="primary" className="flex-1">
            <Link href={`/app/liquidity?mint=${encodeURIComponent(success.mint)}`}>
              {C.createTokenAddLiquidity}
            </Link>
          </Button>
          <Button asChild variant="secondary" className="flex-1">
            <Link href="/app/scanner">{C.createTokenOpenScanner}</Link>
          </Button>
        </div>

        <Button variant="ghost" onClick={props.onReset}>
          {C.createTokenCreateAnother}
        </Button>
      </div>
    );
  }

  const reviewRows: Array<[string, string]> = [
    ['Name', formData.name],
    ['Symbol', formData.symbol],
    ['Total Supply', formData.totalSupply],
    ['Decimals', formData.decimals],
    ['Description', formData.description || '—'],
    ['Website', formData.website || '—'],
    ['Twitter', formData.twitter || '—'],
    ['Telegram', formData.telegram || '—'],
    ['Logo', props.logoPreview ? 'Uploaded (IPFS)' : 'None'],
    [
      'Revoke Mint',
      options.revokeMint ? 'Yes' : 'No',
    ],
    ['Revoke Freeze', options.revokeFreeze ? 'Yes' : 'No'],
    ['Immutable Metadata', options.makeImmutable ? 'Yes' : 'No'],
  ];

  const createDisabled = !connected || isLoading || txDisabled;

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-x-8 gap-y-1.5 sm:grid-cols-2">
        {reviewRows.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-4 border-b border-gh-border-subtle/40 py-1 text-sm">
            <span className="text-gh-muted">{label}</span>
            <span className="truncate font-mono text-gh-text">{value}</span>
          </div>
        ))}
      </div>

      <div className="rounded-lg border border-gh-border bg-gh-surface p-4">
        <FeeTable fees={fees} />
      </div>

      <div className="rounded-lg border border-accent/20 bg-accent/5 p-3 text-xs text-gh-muted">
        {C.createTokenNetworkNote(IS_MAINNET ? 'Mainnet' : 'Devnet')}
      </div>

      <Button
        onClick={props.onSubmit}
        disabled={createDisabled}
        loading={isLoading}
        variant="primary"
        size="lg"
        aria-label={C.createTokenButtonLabel}
      >
        {isLoading ? statusMsg || C.createTokenButtonLoading : C.createTokenButtonLabel}
      </Button>
      {!connected && <p className="text-center text-xs text-gh-subtle">{C.walletNotConnected}</p>}
      {txDisabled && (
        <p className="text-center text-xs text-negative">{C.txDisabledByNetwork}</p>
      )}
    </div>
  );
}
