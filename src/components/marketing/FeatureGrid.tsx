'use client';

/**
 * FeatureGrid — landing section listing product features.
 * P03 Task 4: each card uses StaggerItem with animated icon scale-in.
 * Uses HoverLift from P02 motion system.
 */

import * as React from 'react';
import { motion } from 'motion/react';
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
import { Stagger, StaggerItem, HoverLift } from '@/components/motion';
import { useReducedMotionSafe } from '@/lib/motion';

const ICON_MAP: Record<string, LucideIcon> = {
  Search,
  ShieldAlert,
  ArrowLeftRight,
  Layers,
  PlusCircle,
  BrainCircuit,
  Code2,
};

function AnimatedIcon({ icon: Icon }: { icon: LucideIcon }) {
  const reduced = useReducedMotionSafe();
  if (reduced) {
    return (
      <span
        className="p-2 rounded-md"
        style={{ backgroundColor: 'color-mix(in srgb, var(--gh-amber) 10%, transparent)' }}
      >
        <Icon size={18} strokeWidth={1.75} style={{ color: 'var(--gh-amber)' }} />
      </span>
    );
  }
  return (
    <motion.span
      className="p-2 rounded-md inline-flex"
      style={{ backgroundColor: 'color-mix(in srgb, var(--gh-amber) 10%, transparent)' }}
      variants={{
        hidden: { scale: 0.7, opacity: 0 },
        visible: {
          scale: 1,
          opacity: 1,
          transition: { type: 'spring', stiffness: 300, damping: 20 },
        },
      }}
    >
      <Icon size={18} strokeWidth={1.75} style={{ color: 'var(--gh-amber)' }} />
    </motion.span>
  );
}

function FeatureCard({ feature }: { feature: Feature }) {
  const Icon: LucideIcon = ICON_MAP[feature.icon] ?? Search;

  return (
    <HoverLift glow="amber">
      <div
        className="rounded-lg border p-5 flex flex-col gap-3 h-full"
        style={{
          backgroundColor: 'var(--gh-card)',
          borderColor: 'var(--gh-border-subtle)',
        }}
      >
        <div className="flex items-start justify-between gap-2">
          <AnimatedIcon icon={Icon} />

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
    </HoverLift>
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

        <Stagger className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {FEATURES.map((feature) => (
            <StaggerItem key={feature.id}>
              <FeatureCard feature={feature} />
            </StaggerItem>
          ))}
        </Stagger>
      </div>
    </section>
  );
}
