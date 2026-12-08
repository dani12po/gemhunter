'use client';

import { Badge, Label, Switch } from '@/components/ui';
import { TRADE_CONTENT as C } from '@/content/trade';
import type { CreateTokenFees } from '@/lib/token/fees';
import type { CreateTokenSecurityOptions } from './types';

export interface Step2Props {
  options: CreateTokenSecurityOptions;
  setOptions: (updater: (prev: CreateTokenSecurityOptions) => CreateTokenSecurityOptions) => void;
  fees: CreateTokenFees;
}

export function CreateTokenStep2({ options, setOptions, fees }: Step2Props) {
  const isFullySecure = options.revokeMint && options.revokeFreeze && options.makeImmutable;

  const toggles: Array<{
    key: keyof CreateTokenSecurityOptions;
    label: string;
    info: string;
  }> = [
    {
      key: 'revokeMint',
      label: `${C.createTokenRevokeMint} (+0.01)`,
      info: C.createTokenRevokeMintInfo,
    },
    {
      key: 'revokeFreeze',
      label: `${C.createTokenRevokeFreeze} (+0.01)`,
      info: C.createTokenRevokeFreezeInfo,
    },
    {
      key: 'makeImmutable',
      label: 'Immutable Metadata (+0.01)',
      info: C.createTokenImmutableInfo,
    },
  ];

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-accent">Security Options</h3>
        <Badge variant={isFullySecure ? 'positive' : 'warning'}>
          {isFullySecure ? 'SAFE' : 'RISK'}
        </Badge>
      </div>

      <div className="flex flex-col gap-4">
        {toggles.map(({ key, label, info }) => (
          <div key={key} className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <Label className="cursor-pointer text-sm text-gh-text" htmlFor={`opt-${key}`}>
                {label}
              </Label>
              <p className="text-xs text-gh-muted">{info}</p>
            </div>
            <Switch
              id={`opt-${key}`}
              checked={options[key]}
              onCheckedChange={(checked) => setOptions((prev) => ({ ...prev, [key]: checked }))}
            />
          </div>
        ))}
      </div>

      <div className="rounded-lg border border-gh-border bg-gh-surface p-4">
        <div className="mb-2 text-xs font-bold uppercase tracking-wide text-gh-muted">
          {C.createTokenFeesTitle}
        </div>
        <FeeTable fees={fees} />
      </div>
    </div>
  );
}

export function FeeTable({ fees }: { fees: CreateTokenFees }) {
  const rows: Array<[string, string]> = [
    [C.createTokenFeeBase, `${fees.base.toFixed(2)} SOL`],
    [C.createTokenFeeOptional, `${fees.optional.toFixed(2)} SOL`],
    [C.createTokenFeeSecurity, `${fees.security.toFixed(2)} SOL`],
  ];
  return (
    <div className="flex flex-col gap-1.5">
      {rows.map(([label, value]) => (
        <div key={label} className="flex justify-between text-sm">
          <span className="text-gh-muted">{label}</span>
          <span className="font-mono text-gh-text">{value}</span>
        </div>
      ))}
      <div className="mt-1 flex justify-between border-t border-gh-border pt-1.5 text-sm font-bold">
        <span className="text-gh-text">{C.createTokenFeeTotal}</span>
        <span className="font-mono text-accent">{fees.total.toFixed(2)} SOL</span>
      </div>
    </div>
  );
}
