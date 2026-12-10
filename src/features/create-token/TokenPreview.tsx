'use client';

import { Badge } from '@/components/ui';
import { AnimatedNumber } from '@/components/motion/AnimatedNumber';
import type { CreateTokenFormData } from './types';

/** Live token preview card with AnimatedNumber for supply count. */
export function TokenPreview({
  formData,
  logoPreview,
}: {
  formData: CreateTokenFormData;
  logoPreview: string;
}) {
  const supplyNum = Number(formData.totalSupply?.replace(/[^0-9.]/g, '') || 0);

  return (
    <div className="rounded-xl border border-gh-border-subtle bg-gh-card p-6">
      <div className="mb-6 flex items-start justify-between">
        <div className="flex items-center gap-4">
          {logoPreview ? (
            // eslint-disable-next-line @next/next/no-img-element -- data URL preview, no remote fetch
            <img
              src={logoPreview}
              alt="Token logo preview"
              className="h-16 w-16 rounded-2xl border-2 border-gh-border-subtle object-cover"
            />
          ) : (
            <div className="flex h-16 w-16 items-center justify-center rounded-xl border-2 border-gh-border-subtle bg-gh-surface text-xl font-bold text-accent">
              SPL
            </div>
          )}
          <div>
            <h3 className="text-xl font-bold leading-tight text-gh-text">
              {formData.name || 'Token Name'}
            </h3>
            <span className="font-mono font-bold tracking-wider text-positive">
              {formData.symbol || 'SYMBOL'}
            </span>
          </div>
        </div>
        <Badge variant="info">SPL Token</Badge>
      </div>

      <div className="mb-6 grid grid-cols-2 gap-4">
        <div className="rounded-xl border border-gh-border-subtle/40 bg-gh-surface p-3">
          <div className="mb-1 text-[10px] font-bold uppercase tracking-wider text-gh-muted">
            Total Supply
          </div>
          <div className="font-mono text-base font-bold text-gh-text">
            {supplyNum > 0 ? (
              <AnimatedNumber value={supplyNum} flash={false} />
            ) : (
              formData.totalSupply || '0'
            )}
          </div>
        </div>
        <div className="rounded-xl border border-gh-border-subtle/40 bg-gh-surface p-3">
          <div className="mb-1 text-[10px] font-bold uppercase tracking-wider text-gh-muted">
            Decimals
          </div>
          <div className="font-mono text-base font-bold text-gh-text">{formData.decimals}</div>
        </div>
      </div>

      <div>
        <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-gh-muted">
          Description
        </div>
        <p className="min-h-[40px] text-sm leading-relaxed text-gh-muted">
          {formData.description || 'No description provided.'}
        </p>
      </div>

      <div className="mt-4 flex items-center gap-2 border-t border-gh-border-subtle/40 pt-3 text-[10px] font-bold text-gh-subtle">
        {formData.website && <span className="rounded bg-gh-surface px-1.5 py-1">WEB</span>}
        {formData.twitter && <span className="rounded bg-gh-surface px-1.5 py-1">TWT</span>}
        {formData.telegram && <span className="rounded bg-gh-surface px-1.5 py-1">TG</span>}
        {!formData.website && !formData.twitter && !formData.telegram && (
          <span className="italic">No social links</span>
        )}
      </div>
    </div>
  );
}
