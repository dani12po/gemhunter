'use client';

import * as React from 'react';
import * as Accordion from '@radix-ui/react-accordion';
import { ChevronDown } from 'lucide-react';
import { FAQ_ITEMS } from '@/content/landing';

export function Faq() {
  return (
    <section
      aria-labelledby="faq-heading"
      className="py-16 md:py-20 border-t border-gh-border-subtle"
    >
      <div className="max-w-[1200px] mx-auto px-4 md:px-6">
        <div className="mb-10 text-center">
          <h2
            id="faq-heading"
            className="text-2xl md:text-3xl font-bold text-gh-text mb-3"
          >
            Frequently asked questions
          </h2>
        </div>

        <div className="max-w-2xl mx-auto">
          <Accordion.Root type="multiple" className="flex flex-col gap-1">
            {FAQ_ITEMS.map((item) => (
              <Accordion.Item
                key={item.id}
                value={item.id}
                className="rounded-lg border overflow-hidden"
                style={{
                  backgroundColor: 'var(--gh-card)',
                  borderColor: 'var(--gh-border-subtle)',
                }}
              >
                <Accordion.Header>
                  <Accordion.Trigger
                    className="w-full flex items-center justify-between gap-4 px-5 py-4 text-left text-sm font-medium text-gh-text hover:bg-gh-card-hover transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset group"
                    style={{ WebkitTapHighlightColor: 'transparent' }}
                  >
                    <span>{item.question}</span>
                    <ChevronDown
                      size={16}
                      strokeWidth={1.75}
                      className="shrink-0 text-gh-muted transition-transform duration-200 group-data-[state=open]:rotate-180"
                    />
                  </Accordion.Trigger>
                </Accordion.Header>
                <Accordion.Content className="overflow-hidden data-[state=open]:animate-none data-[state=closed]:animate-none">
                  <div
                    className="px-5 pb-4 pt-0 text-sm text-gh-muted leading-relaxed"
                    style={{ borderTop: '1px solid var(--gh-border-subtle)' }}
                  >
                    {item.answer}
                  </div>
                </Accordion.Content>
              </Accordion.Item>
            ))}
          </Accordion.Root>
        </div>
      </div>
    </section>
  );
}
