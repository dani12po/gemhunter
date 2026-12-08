import { ImageResponse } from 'next/og';

export const runtime = 'edge';
export const alt = 'Gem Hunter — Solana Token Scanner';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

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
          // allow-hex: hex values required in ImageResponse inline styles (no Tailwind)
          background: '#1a1a1a',
          fontFamily: 'system-ui, sans-serif',
        }}
      >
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
            stroke="#f5a623"
            stroke-width="2"
          />
          <polygon
            points="16,2 29,10 16,18 3,10"
            fill="#f5a623"
            fill-opacity="0.35"
            stroke="#f5a623"
            stroke-width="0.75"
          />
        </svg>

        <div
          style={{
            fontSize: 56,
            fontWeight: 700,
            color: '#e8e8e8',
            marginBottom: 16,
            letterSpacing: '-0.02em',
          }}
        >
          Gem Hunter
        </div>
        <div
          style={{
            fontSize: 24,
            color: '#aaaaaa',
            maxWidth: 700,
            textAlign: 'center',
            lineHeight: 1.4,
          }}
        >
          Real-time Solana token scanner with on-chain risk signals and non-custodial swaps.
        </div>
      </div>
    ),
    { ...size },
  );
}
