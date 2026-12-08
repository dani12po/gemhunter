import '../styles/globals.css';
import '../styles/wallet.css';
import '@solana/wallet-adapter-react-ui/styles.css';
import { fontSans, fontMono } from '../styles/fonts';
import { SolanaProvider } from '../components/shared/SolanaProvider';
import { Toaster } from 'sonner';

export const metadata = {
  title: 'Gem Hunter | Solana Token Scanner',
  description: 'Find the next 100x gem on Solana',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${fontSans.variable} ${fontMono.variable}`}>
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="theme-color" content="#1a1a1a" /> {/* allow-hex: matches locked token --gh-bg */}
        <meta name="color-scheme" content="dark" />
      </head>
      <body>
        <SolanaProvider>{children}</SolanaProvider>
        <Toaster
          position="top-right"
          toastOptions={{
            style: {
              background: 'var(--gh-surface)',
              border: '1px solid var(--gh-border)',
              color: 'var(--gh-text)',
              fontSize: '13px',
            },
          }}
          aria-live="polite"
        />
      </body>
    </html>
  );
}
