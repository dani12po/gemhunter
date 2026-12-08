import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Gem Hunter',
    short_name: 'GemHunter',
    description: 'Real-time Solana token scanner with on-chain risk signals and non-custodial swaps.',
    start_url: '/app/scanner',
    display: 'standalone',
    orientation: 'portrait',
    // allow-hex: hex values required by web app manifest spec (not Tailwind context)
    background_color: '#1a1a1a',
    theme_color: '#1a1a1a',
    icons: [
      {
        src: '/icon.svg',
        sizes: 'any',
        type: 'image/svg+xml',
        purpose: 'any',
      },
    ],
    categories: ['finance', 'utilities'],
  };
}
