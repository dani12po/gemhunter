import '../styles/globals.css';
import '../styles/wallet.css';
import '@solana/wallet-adapter-react-ui/styles.css';
import { fontSans, fontMono } from '../styles/fonts';
import type { Metadata, Viewport } from 'next';

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_APP_URL ?? 'https://gemhunter.app',
  ),
  title: {
    default: 'Gem Hunter',
    template: '%s · Gem Hunter',
  },
  description:
    'Real-time Solana token scanner with on-chain risk signals and non-custodial swaps.',
  openGraph: {
    type: 'website',
    siteName: 'Gem Hunter',
    description:
      'Real-time Solana token scanner with on-chain risk signals and non-custodial swaps.',
  },
  twitter: {
    card: 'summary_large_image',
  },
};

export const viewport: Viewport = {
  themeColor: '#1a1a1a', // allow-hex: matches locked token --gh-bg
  colorScheme: 'dark',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${fontSans.variable} ${fontMono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
