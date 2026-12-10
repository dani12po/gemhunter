/**
 * src/middleware.ts
 *
 * Next.js Edge middleware (T3):
 * - Generates a per-request nonce and sets it in the `x-nonce` response header
 *   so that layout.tsx can read it via headers() and pass it to <Script nonce>.
 * - Sets Content-Security-Policy-Report-Only with the nonce.
 *   Report-Only mode: violations are reported but not blocked.
 *   Switch to `Content-Security-Policy` after all violations are resolved.
 * - Applies CORS: reflects origin only when it is in ALLOWED_ORIGINS list.
 * - Removes unsafe-eval from CSP in production.
 *
 * connect-src hosts: derived from env at module init; never wildcard.
 */

import { NextResponse, type NextRequest } from 'next/server';

// ─── CORS ─────────────────────────────────────────────────────────────────────

function getAllowedOrigins(): string[] {
  const raw = process.env.ALLOWED_ORIGIN ?? 'https://gemhunter.app';
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

// ─── connect-src hosts ───────────────────────────────────────────────────────

function getConnectSrcHosts(): string {
  const hosts: string[] = ["'self'"];

  // RPC endpoints from env (never add wildcards)
  const rpcUrls = [
    process.env.NEXT_PUBLIC_RPC_URL,
    process.env.NEXT_PUBLIC_MAINNET_RPC_URL,
    process.env.NEXT_PUBLIC_DEVNET_RPC_URL,
  ].filter(Boolean) as string[];

  for (const url of rpcUrls) {
    try {
      const parsed = new URL(url);
      hosts.push(`${parsed.protocol}//${parsed.host}`);
      // Add WSS variant
      const wsProto = parsed.protocol === 'https:' ? 'wss:' : 'ws:';
      hosts.push(`${wsProto}//${parsed.host}`);
    } catch {
      // Skip malformed URLs
    }
  }

  // Solana public devnet (always needed for wallet adapter)
  hosts.push('https://api.devnet.solana.com');
  hosts.push('wss://api.devnet.solana.com');

  // DexScreener API (used by market routes via browser → server proxy, but
  // wallet adapters may also open connections to known endpoints)
  hosts.push('https://api.dexscreener.com');

  return [...new Set(hosts)].join(' ');
}

// ─── CSP builder ─────────────────────────────────────────────────────────────

function buildCsp(nonce: string): string {
  const isDev = process.env.NODE_ENV === 'development';

  // script-src: allow nonce-based scripts + strict-dynamic propagation.
  // unsafe-eval is only allowed in development (for Next.js HMR and fast refresh).
  const scriptSrc = isDev
    ? `'self' 'nonce-${nonce}' 'strict-dynamic' 'unsafe-eval'`
    : `'self' 'nonce-${nonce}' 'strict-dynamic'`;

  const connectSrc = getConnectSrcHosts();

  const directives = [
    "default-src 'self'",
    `script-src ${scriptSrc}`,
    // Tailwind / Next.js inject inline styles; nonce-based style is preferred
    // but requires significant layout changes. unsafe-inline is a known trade-off
    // documented here (GH-S07).
    "style-src 'self' 'unsafe-inline'",
    // Image sources used by token avatars and logos
    "img-src 'self' data: https://dd.dexscreener.com https://cdn.dexscreener.com https://gateway.pinata.cloud https://ipfs.io https://arweave.net https://cdn.pump.fun https://raw.githubusercontent.com",
    "font-src 'self'",
    `connect-src ${connectSrc}`,
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'",
    'report-uri /api/csp-report',
  ];

  return directives.join('; ');
}

// ─── Middleware ───────────────────────────────────────────────────────────────

export function middleware(req: NextRequest): NextResponse {
  // Generate a fresh nonce for this request
  const array = new Uint8Array(16);
  crypto.getRandomValues(array);
  const nonce = Buffer.from(array).toString('base64');

  const response = NextResponse.next();

  // Pass nonce to layout via response header (layout reads via headers())
  response.headers.set('x-nonce', nonce);

  // CSP: enforced or report-only depending on CSP_ENFORCE env flag.
  // Set CSP_ENFORCE=true only after /api/csp-report shows clean traffic.
  // See docs/DEPLOYMENT_CHECKLIST.md § CSP enforcement.
  const cspEnforce = process.env.CSP_ENFORCE === 'true';
  if (cspEnforce) {
    response.headers.set('Content-Security-Policy', buildCsp(nonce));
    response.headers.delete('Content-Security-Policy-Report-Only');
  } else {
    response.headers.set('Content-Security-Policy-Report-Only', buildCsp(nonce));
    // Remove old CSP set by next.config.js (middleware takes over)
    response.headers.delete('Content-Security-Policy');
  }

  // CORS
  const origin = req.headers.get('origin');
  if (origin) {
    const allowedOrigins = getAllowedOrigins();
    if (allowedOrigins.includes(origin)) {
      response.headers.set('Access-Control-Allow-Origin', origin);
      response.headers.set('Vary', 'Origin');
    }
    // Do not set ACAO for unknown origins (no wildcard)
  }

  // Cross-Origin-Opener-Policy: allow wallet popups
  response.headers.set('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');

  return response;
}

export const config = {
  // Run on all routes except static assets and Next.js internals
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml|manifest.json).*)',
  ],
};
