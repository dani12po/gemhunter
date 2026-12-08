import { SolanaProvider } from '@/components/shared/SolanaProvider';
import { QueryProvider } from '@/components/shared/QueryProvider';
import { AppProvider } from '@/lib/context/AppContext';
import { AppShell } from '@/components/layout/AppShell';
import { Toaster } from 'sonner';

export const metadata = {
  robots: { index: false, follow: false },
};

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <SolanaProvider>
      <QueryProvider>
        <AppProvider>
          <AppShell>{children}</AppShell>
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
        </AppProvider>
      </QueryProvider>
    </SolanaProvider>
  );
}
