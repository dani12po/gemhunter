import type { Metadata } from 'next';
import { ShieldCheck, KeyRound, Database, Eye, AlertTriangle } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Security — Gem Hunter',
  description:
    'Non-custodial security model. Your keys never leave your wallet. No user database. How we handle data and how to report vulnerabilities.',
  alternates: { canonical: 'https://gemhunter.app/security' },
  openGraph: {
    title: 'Security — Gem Hunter',
    description: 'Non-custodial. No key storage. No user database.',
    url: 'https://gemhunter.app/security',
  },
  robots: { index: true, follow: true },
};

export default function SecurityPage() {
  return (
    <main id="main-content" className="max-w-[800px] mx-auto px-4 md:px-6 py-16">
      <div className="mb-10">
        <h1 className="text-3xl font-bold text-gh-text mb-3">Security</h1>
        <p className="text-gh-muted text-base leading-relaxed">
          Gem Hunter is non-custodial. This page explains our security model, what data we store,
          and how to responsibly disclose vulnerabilities.
        </p>
      </div>

      {/* Non-custodial model */}
      <section aria-labelledby="custodial-heading" className="mb-10">
        <h2
          id="custodial-heading"
          className="text-xl font-bold text-gh-text mb-5 flex items-center gap-2"
        >
          <ShieldCheck size={20} strokeWidth={1.75} style={{ color: 'var(--gh-green)' }} />
          Non-custodial model
        </h2>
        <div className="space-y-4">
          {[
            {
              icon: KeyRound,
              title: 'Private keys never leave your wallet',
              body: 'Gem Hunter never accesses, requests, stores, or transmits your private keys or seed phrase. The application reads only your public key (wallet address) for display and on-chain lookups.',
            },
            {
              icon: Eye,
              title: 'Transactions signed locally',
              body: 'Every transaction (swap, liquidity, token creation) is constructed client-side and presented to your wallet extension for signing. The server never holds an unsigned or signed transaction beyond the HTTP response.',
            },
            {
              icon: Database,
              title: 'No user database',
              body: 'There are no user accounts, passwords, or server-side user profiles. Your scanner preferences and watchlist are stored exclusively in your browser\'s localStorage. This data never leaves your device.',
            },
          ].map((point) => {
            const Icon = point.icon;
            return (
              <div
                key={point.title}
                className="rounded-lg border p-5 flex gap-4"
                style={{
                  backgroundColor: 'var(--gh-card)',
                  borderColor: 'var(--gh-border-subtle)',
                }}
              >
                <span
                  className="p-2 rounded-md h-fit shrink-0"
                  style={{
                    backgroundColor: 'color-mix(in srgb, var(--gh-green) 10%, transparent)',
                    color: 'var(--gh-green)',
                  }}
                >
                  <Icon size={18} strokeWidth={1.75} />
                </span>
                <div>
                  <h3 className="text-sm font-semibold text-gh-text mb-1">{point.title}</h3>
                  <p className="text-sm text-gh-muted leading-relaxed">{point.body}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Storage policy */}
      <section aria-labelledby="storage-heading" className="mb-10">
        <h2 id="storage-heading" className="text-xl font-bold text-gh-text mb-4">
          Data storage policy
        </h2>
        <div
          className="rounded-lg border overflow-hidden"
          style={{ borderColor: 'var(--gh-border-subtle)' }}
        >
          <table className="w-full text-sm">
            <thead>
              <tr
                className="text-left border-b border-gh-border-subtle"
                style={{ backgroundColor: 'var(--gh-surface)' }}
              >
                <th className="px-4 py-3 text-gh-muted font-medium">Data</th>
                <th className="px-4 py-3 text-gh-muted font-medium">Where stored</th>
                <th className="px-4 py-3 text-gh-muted font-medium">Leaves device?</th>
              </tr>
            </thead>
            <tbody>
              {[
                ['Scanner filters & presets', 'localStorage', 'No'],
                ['Watchlist tokens', 'localStorage', 'No'],
                ['Wallet address (public key)', 'Session memory', 'Only for on-chain lookups'],
                ['Auth proof token', 'Session memory', 'Sent with API requests (expires 5 min)'],
                ['Token market data', 'Browser cache', 'Fetched from DexScreener'],
                ['Swap quotes', 'Never persisted', 'Fetched from Jupiter per request'],
              ].map(([data, where, leaves]) => (
                <tr
                  key={data}
                  className="border-b border-gh-border-subtle last:border-0"
                  style={{ backgroundColor: 'var(--gh-card)' }}
                >
                  <td className="px-4 py-3 text-gh-text">{data}</td>
                  <td className="px-4 py-3 text-gh-muted">{where}</td>
                  <td
                    className="px-4 py-3 text-sm"
                    style={{ color: leaves === 'No' ? 'var(--gh-green)' : 'var(--gh-muted)' }}
                  >
                    {leaves}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Security headers */}
      <section aria-labelledby="headers-heading" className="mb-10">
        <h2 id="headers-heading" className="text-xl font-bold text-gh-text mb-4">
          HTTP security headers
        </h2>
        <p className="text-sm text-gh-muted leading-relaxed mb-3">
          All responses include the following security headers:
        </p>
        <ul className="space-y-2 text-sm text-gh-muted">
          {[
            'Content-Security-Policy — restricts resource origins',
            'X-Frame-Options: DENY — prevents clickjacking',
            'X-Content-Type-Options: nosniff — prevents MIME sniffing',
            'Referrer-Policy: strict-origin-when-cross-origin',
            'Strict-Transport-Security — HTTPS enforced',
          ].map((h) => (
            <li key={h} className="flex items-start gap-2">
              <span style={{ color: 'var(--gh-blue)', marginTop: '2px' }}>·</span>
              <span className="font-mono text-xs">{h}</span>
            </li>
          ))}
        </ul>
      </section>

      {/* Threat model summary */}
      <section aria-labelledby="threat-heading" className="mb-10">
        <h2 id="threat-heading" className="text-xl font-bold text-gh-text mb-4">
          Threat model summary
        </h2>
        <div className="space-y-3 text-sm text-gh-muted">
          <p>
            <strong className="text-gh-text">In scope:</strong> Unauthorized API access, replay
            attacks on auth tokens, XSS leading to wallet drain prompts, CSRF on state-changing
            endpoints.
          </p>
          <p>
            <strong className="text-gh-text">Mitigations:</strong> Ed25519 wallet-signed
            challenges (5-min TTL), HMAC-verified proof tokens with timing-safe comparison, CSP
            headers, no server-side key material.
          </p>
          <p>
            <strong className="text-gh-text">Accepted risks (documented):</strong> Single-instance
            in-memory rate limiting (not consistent across serverless instances), localStorage
            without schema validation, partial wallet history.
          </p>
          <p>
            See{' '}
            <code className="text-xs rounded px-1" style={{ backgroundColor: 'var(--gh-raised)' }}>
              docs/SECURITY_FINDINGS.md
            </code>{' '}
            and{' '}
            <code className="text-xs rounded px-1" style={{ backgroundColor: 'var(--gh-raised)' }}>
              docs/KNOWN_LIMITATIONS.md
            </code>{' '}
            in the repository for the full list.
          </p>
        </div>
      </section>

      {/* Responsible disclosure */}
      <section aria-labelledby="disclosure-heading">
        <h2
          id="disclosure-heading"
          className="text-xl font-bold text-gh-text mb-4 flex items-center gap-2"
        >
          <AlertTriangle size={18} strokeWidth={1.75} style={{ color: 'var(--gh-amber)' }} />
          Responsible disclosure
        </h2>
        <div
          className="rounded-lg border p-5"
          style={{
            backgroundColor: 'var(--gh-card)',
            borderColor: 'var(--gh-border-subtle)',
          }}
        >
          <p className="text-sm text-gh-muted leading-relaxed mb-3">
            If you discover a security vulnerability, please report it privately before public
            disclosure. We will acknowledge reports within 48 hours and aim to patch critical issues
            within 7 days.
          </p>
          <p className="text-sm text-gh-muted leading-relaxed mb-3">
            {/* TODO: Replace with verified contact before launch */}
            Contact:{' '}
            <span className="font-mono text-xs text-gh-text rounded px-1" style={{ backgroundColor: 'var(--gh-raised)' }}>
              security@[your-domain]
            </span>{' '}
            <span className="text-gh-subtle">(TODO: set actual contact before launch)</span>
          </p>
          <p className="text-sm text-gh-muted leading-relaxed">
            Please include: description of the issue, reproduction steps, potential impact, and your
            contact information. We do not have a formal bug bounty program at this time.
          </p>
        </div>
      </section>
    </main>
  );
}
