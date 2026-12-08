import * as React from 'react';
import Link from 'next/link';

interface LogoProps {
  size?: number;
  showWordmark?: boolean;
  href?: string;
  className?: string;
}

/** GemSvg — simple amber diamond/gem shape, no third-party logos */
function GemSvg({ size = 20 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      {/* top facet */}
      <polygon
        points="10,2 17,7 10,10 3,7"
        fill="var(--gh-amber)"
        fillOpacity="0.35"
        stroke="var(--gh-amber)"
        strokeWidth="0.75"
      />
      {/* body */}
      <polygon
        points="10,2 17,7 14,18 6,18 3,7"
        fill="none"
        stroke="var(--gh-amber)"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function Logo({ size = 20, showWordmark = true, href = '/', className }: LogoProps) {
  const inner = (
    <span className={`inline-flex items-center gap-2 ${className ?? ''}`}>
      <GemSvg size={size} />
      {showWordmark && (
        <span
          className="font-semibold text-gh-text"
          style={{ fontSize: Math.max(13, Math.round(size * 0.75)) }}
        >
          Gem Hunter
        </span>
      )}
    </span>
  );

  if (!href) return inner;

  return (
    <Link href={href} className="no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--gh-amber)] rounded-sm">
      {inner}
    </Link>
  );
}
