import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Gem Hunter',
    short_name: 'GemHunter',
    description: 'Real-time Solana token scanner with on-chain risk signals and non-custodial swaps.',
    start_url: '/app/scanner',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#1a1a1a', // allow-hex: manifest spec requires literal hex
    theme_color: '#1a1a1a', // allow-hex: manifest spec requires literal hex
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
