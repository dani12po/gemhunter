import * as React from 'react';
import {
  Search,
  ShieldAlert,
  ArrowLeftRight,
  Layers,
  PlusCircle,
  BrainCircuit,
  Code2,
  type LucideIcon,
} from 'lucide-react';
import { FEATURES } from '@/content/landing';
import type { Feature } from '@/content/landing';

const ICON_MAP: Record<string, LucideIcon> = {
  Search,
  ShieldAlert,
  ArrowLeftRight,
  Layers,
  PlusCircle,
  BrainCircuit,
  Code2,
};

function FeatureCard({ feature }: { feature: Feature }) {
  const Icon: LucideIcon = ICON_MAP[feature.icon] ?? Search;

  return (
    <div
      className="rounded-lg border p-5 flex flex-col gap-3"
      style={{
        backgroundColor: 'var(--gh-card)',
        borderColor: 'var(--gh-border-subtle)',
      }}
    >
      <div className="flex items-start justify-between gap-2">
        <span
          className="p-2 rounded-md"
          style={{ backgroundColor: 'color-mix(in srgb, var(--gh-amber) 10%, transparent)' }}
        >
          <Icon
            size={18}
            strokeWidth={1.75}
            style={{ color: 'var(--gh-amber)' }}
          />
        </span>

        {feature.status === 'experimental' && (
          <span
            className="text-xs font-semibold px-2 py-0.5 rounded-full border"
            style={{
              color: 'var(--gh-amber)',
              borderColor: 'color-mix(in srgb, var(--gh-amber) 30%, transparent)',
              backgroundColor: 'color-mix(in srgb, var(--gh-amber) 10%, transparent)',
            }}
          >
            Experimental
          </span>
        )}
        {feature.status === 'planned' && (
          <span
            className="text-xs font-semibold px-2 py-0.5 rounded-full border"
            style={{
              color: 'var(--gh-blue)',
              borderColor: 'color-mix(in srgb, var(--gh-blue) 30%, transparent)',
              backgroundColor: 'color-mix(in srgb, var(--gh-blue) 10%, transparent)',
            }}
          >
            Planned
          </span>
        )}
      </div>

      <div>
        <h3 className="text-sm font-semibold text-gh-text mb-1">{feature.title}</h3>
        <p className="text-sm text-gh-muted leading-relaxed">{feature.description}</p>
      </div>
    </div>
  );
}

export function FeatureGrid() {
  return (
    <section
      id="features"
      aria-labelledby="features-heading"
      className="py-16 md:py-20"
    >
      <div className="max-w-[1200px] mx-auto px-4 md:px-6">
        <div className="mb-10 text-center">
          <h2
            id="features-heading"
            className="text-2xl md:text-3xl font-bold text-gh-text mb-3"
          >
            Everything you need to scan tokens
          </h2>
          <p className="text-gh-muted text-base max-w-xl mx-auto">
            Built for Solana. Non-custodial. No account needed to get started.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {FEATURES.map((feature) => (
            <FeatureCard key={feature.id} feature={feature} />
          ))}
        </div>
      </div>
    </section>
  );
}
