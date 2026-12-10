'use client';

import { cn } from '@/lib/cn';
import { TRADE_CONTENT as C } from '@/content/trade';

const STEPS: Array<{ n: 1 | 2 | 3; label: string }> = [
  { n: 1, label: C.createTokenStep1Title },
  { n: 2, label: C.createTokenStep2Title },
  { n: 3, label: C.createTokenStep3Title },
];

export function WizardStepper({ current }: { current: 1 | 2 | 3 }) {
  const progressPct = Math.round(((current - 1) / (STEPS.length - 1)) * 100);

  return (
    <div className="mb-4 space-y-2">
      {/* Progress bar */}
      <div className="h-1 w-full overflow-hidden rounded-full bg-gh-raised">
        <div
          className="h-full rounded-full bg-accent transition-all duration-500 ease-out"
          style={{ width: `${progressPct}%` }}
          role="progressbar"
          aria-valuenow={current}
          aria-valuemin={1}
          aria-valuemax={STEPS.length}
        />
      </div>

      <ol className="flex items-center gap-2" aria-label="Progress">
        {STEPS.map(({ n, label }, i) => {
          const state = n < current ? 'done' : n === current ? 'active' : 'todo';
          return (
            <li key={n} className="flex items-center gap-2">
              <span
                className={cn(
                  'flex h-6 w-6 items-center justify-center rounded-full border text-xs font-semibold transition-colors duration-300',
                  state === 'done' && 'border-positive bg-positive/15 text-positive',
                  state === 'active' && 'border-accent bg-accent/15 text-accent',
                  state === 'todo' && 'border-gh-border text-gh-subtle',
                )}
                aria-current={state === 'active' ? 'step' : undefined}
              >
                {n}
              </span>
              <span
                className={cn(
                  'text-xs transition-colors duration-300',
                  state === 'todo' ? 'text-gh-subtle' : 'text-gh-text',
                )}
              >
                {label}
              </span>
              {i < STEPS.length - 1 && <span aria-hidden className="text-gh-subtle">—</span>}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
