'use client';

/**
 * HowItWorks — connected stepper with a line that 'draws' on scroll.
 * P03 Task 4: SVG path animation via CSS stroke-dashoffset,
 * triggered when section enters viewport via IntersectionObserver.
 */

import * as React from 'react';
import { HOW_IT_WORKS } from '@/content/landing';

function StepUI({
  step,
}: {
  step: (typeof HOW_IT_WORKS)[0];
  isLast?: boolean;
}) {
  const isFirst = step.number === 1;
  const isSecond = step.number === 2;
  const isThird = step.number === 3;

  return (
    <div className="flex flex-col gap-4 relative">
      {/* Step number badge */}
      <div className="flex items-center gap-3">
        <span
          className="w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold shrink-0 relative z-10"
          style={{
            backgroundColor: 'color-mix(in srgb, var(--gh-amber) 15%, transparent)',
            color: 'var(--gh-amber)',
            border: '1px solid color-mix(in srgb, var(--gh-amber) 25%, transparent)',
          }}
        >
          {step.number}
        </span>
        <h3 className="text-base font-semibold text-gh-text">{step.title}</h3>
      </div>

      {/* Description */}
      <p className="text-sm text-gh-muted leading-relaxed pl-11">{step.description}</p>

      {/* Hint */}
      <p className="text-xs text-gh-subtle pl-11">{step.hint}</p>

      {/* Mini UI illustration */}
      <div
        className="ml-11 rounded-lg border p-3 text-xs font-mono"
        style={{
          backgroundColor: 'var(--gh-card)',
          borderColor: 'var(--gh-border-subtle)',
          color: 'var(--gh-muted)',
        }}
      >
        {isFirst && (
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 opacity-60">
              <span className="text-gh-subtle">Filter:</span>
              <span
                className="px-1.5 py-0.5 rounded text-xs"
                style={{ backgroundColor: 'var(--gh-raised)', color: 'var(--gh-amber)' }}
              >
                Age &lt; 24h
              </span>
              <span
                className="px-1.5 py-0.5 rounded text-xs"
                style={{ backgroundColor: 'var(--gh-raised)', color: 'var(--gh-amber)' }}
              >
                Liq &gt; $1K
              </span>
            </div>
            <div className="flex items-center gap-2 text-gh-text opacity-80">
              <span style={{ color: 'var(--gh-green)' }}>●</span> SMPL-A
              <span className="ml-auto text-gh-subtle">score 84</span>
            </div>
            <div className="flex items-center gap-2 text-gh-text opacity-80">
              <span style={{ color: 'var(--gh-amber)' }}>●</span> SMPL-B
              <span className="ml-auto text-gh-subtle">score 71</span>
            </div>
          </div>
        )}

        {isSecond && (
          <div className="space-y-1.5">
            <div className="flex justify-between">
              <span className="text-gh-subtle">Mint authority</span>
              <span style={{ color: 'var(--gh-red)' }}>Enabled ⚠</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gh-subtle">Freeze authority</span>
              <span style={{ color: 'var(--gh-green)' }}>Disabled ✓</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gh-subtle">Top 10 holders</span>
              <span>42%</span>
            </div>
          </div>
        )}

        {isThird && (
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <span
                className="px-2 py-0.5 rounded text-xs font-semibold"
                style={{ backgroundColor: 'var(--gh-amber)', color: 'var(--gh-bg)' }}
              >
                Swap via Jupiter
              </span>
              <span className="text-gh-subtle">or</span>
              <span
                className="px-2 py-0.5 rounded text-xs font-medium border"
                style={{ borderColor: 'var(--gh-border)', color: 'var(--gh-muted)' }}
              >
                Add to watchlist
              </span>
            </div>
            <p className="text-gh-subtle">0.5% platform fee · Sign in wallet</p>
          </div>
        )}
      </div>
    </div>
  );
}

export function HowItWorks() {
  const sectionRef = React.useRef<HTMLElement>(null);
  const [drawProgress, setDrawProgress] = React.useState(0);

  React.useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;

    // Animate stroke-dashoffset as section enters viewport
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          // Animate progress from 0 → 1
          let start: number | null = null;
          const duration = 900;
          function step(ts: number) {
            if (!start) start = ts;
            const elapsed = ts - start;
            const progress = Math.min(elapsed / duration, 1);
            setDrawProgress(progress);
            if (progress < 1) requestAnimationFrame(step);
          }
          requestAnimationFrame(step);
          observer.disconnect();
        }
      },
      { threshold: 0.3 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Connector line length (approximate)
  const totalLength = 200;
  const dashOffset = totalLength * (1 - drawProgress);

  return (
    <section
      id="how-it-works"
      ref={sectionRef}
      aria-labelledby="how-heading"
      className="py-16 md:py-20 border-t border-gh-border-subtle"
    >
      <div className="max-w-[1200px] mx-auto px-4 md:px-6">
        <div className="mb-10 text-center">
          <h2 id="how-heading" className="text-2xl md:text-3xl font-bold text-gh-text mb-3">
            How it works
          </h2>
          <p className="text-gh-muted text-base max-w-xl mx-auto">
            Three steps from discovery to decision — no account required.
          </p>
        </div>

        {/* Desktop: horizontal stepper with animated connector */}
        <div className="hidden md:block relative mb-8">
          {/* Connector SVG */}
          <svg
            className="absolute top-4 left-0 w-full"
            height="2"
            aria-hidden="true"
            preserveAspectRatio="none"
            style={{ overflow: 'visible' }}
          >
            {/* Track */}
            <line
              x1="16.67%"
              y1="1"
              x2="83.33%"
              y2="1"
              stroke="var(--gh-border-subtle)"
              strokeWidth="1"
              vectorEffect="non-scaling-stroke"
            />
            {/* Animated fill */}
            <line
              x1="16.67%"
              y1="1"
              x2="83.33%"
              y2="1"
              stroke="var(--gh-amber)"
              strokeWidth="1.5"
              strokeDasharray={totalLength}
              strokeDashoffset={dashOffset}
              vectorEffect="non-scaling-stroke"
              style={{ transition: 'stroke-dashoffset 0s' }}
            />
          </svg>

          <div className="grid grid-cols-3 gap-8">
            {HOW_IT_WORKS.map((step, i) => (
              <StepUI
                key={step.number}
                step={step}
                isLast={i === HOW_IT_WORKS.length - 1}
              />
            ))}
          </div>
        </div>

        {/* Mobile: vertical stack */}
        <div className="md:hidden grid grid-cols-1 gap-8">
          {HOW_IT_WORKS.map((step, i) => (
            <StepUI
              key={step.number}
              step={step}
              isLast={i === HOW_IT_WORKS.length - 1}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
