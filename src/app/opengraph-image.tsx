import { ImageResponse } from 'next/og';

export const runtime = 'edge';
export const alt = 'GEM HUNTER — Crypto Intelligence Terminal';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

/**
 * Design token colors — hex values required in ImageResponse inline styles.
 * CSS variables are unavailable at the edge; we keep token values in sync here.
 * allow-hex: ImageResponse requires literal color values, not CSS variables.
 */
const TOKEN_COLORS = {
  bg: '#0d0d0f',          // --gh-bg
  surface: '#141417',     // --gh-surface
  card: '#1a1a1f',        // --gh-card
  amber: '#f5a623',       // --gh-amber
  green: '#22c55e',       // --gh-green
  text: '#e8e8f0',        // --gh-text
  muted: '#888898',       // --gh-muted
  border: '#2a2a35',      // --gh-border
} as const;

export default function OGImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          // allow-hex: hex values required in ImageResponse inline styles (no Tailwind/CSS vars)
          background: TOKEN_COLORS.bg,
          fontFamily: 'system-ui, sans-serif',
          position: 'relative',
        }}
      >
        {/* Background gradient blobs */}
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            width: '100%',
            height: '100%',
            background: `radial-gradient(ellipse 50% 50% at 20% 50%, ${TOKEN_COLORS.amber}10, transparent),
                         radial-gradient(ellipse 40% 40% at 80% 30%, ${TOKEN_COLORS.green}08, transparent)`,
          }}
        />

        {/* Gem icon */}
        <svg
          width="80"
          height="80"
          viewBox="0 0 32 32"
          style={{ marginBottom: 24 }}
        >
          <polygon
            points="16,2 29,10 24,30 8,30 3,10"
            fill="none"
            stroke={TOKEN_COLORS.amber}
            strokeWidth="2"
          />
          <polygon
            points="16,2 29,10 16,18 3,10"
            fill={TOKEN_COLORS.amber}
            fillOpacity="0.35"
            stroke={TOKEN_COLORS.amber}
            strokeWidth="0.75"
          />
        </svg>

        {/* Wordmark */}
        <div
          style={{
            fontSize: 56,
            fontWeight: 700,
            // allow-hex
            color: TOKEN_COLORS.text,
            marginBottom: 12,
            letterSpacing: '-0.02em',
          }}
        >
          GEM HUNTER
        </div>

        {/* Tagline */}
        <div
          style={{
            fontSize: 26,
            // allow-hex
            color: TOKEN_COLORS.amber,
            marginBottom: 20,
            fontWeight: 600,
            letterSpacing: '-0.01em',
          }}
        >
          Crypto intelligence terminal
        </div>

        {/* Sub-tagline */}
        <div
          style={{
            fontSize: 20,
            // allow-hex
            color: TOKEN_COLORS.muted,
            maxWidth: 760,
            textAlign: 'center',
            lineHeight: 1.4,
          }}
        >
          Real-time Solana token scanner · On-chain risk signals · Non-custodial swaps
        </div>

        {/* Bottom bar */}
        <div
          style={{
            position: 'absolute',
            bottom: 0,
            left: 0,
            right: 0,
            height: 4,
            background: `linear-gradient(90deg, ${TOKEN_COLORS.amber}, ${TOKEN_COLORS.green})`,
          }}
        />
      </div>
    ),
    { ...size },
  );
}
