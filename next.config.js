/** @type {import('next').NextConfig} */

// Security headers. CSP is now handled by src/middleware.ts (nonce-based, per-request).
// Static headers here: HSTS, X-Frame-Options, Referrer-Policy, Permissions-Policy.
// Note: HSTS does NOT include `preload` by default (safe default; add after domain is
// submitted to the HSTS preload list at https://hstspreload.org/).
const SECURITY_HEADERS = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  {
    key: 'Permissions-Policy',
    value:
      'camera=(), microphone=(), geolocation=(), payment=(), usb=(), bluetooth=(), interest-cohort=()',
  },
  // HSTS without preload (safe default). Add preload only after HSTS preload submission.
  { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' },
  // CSP is intentionally omitted here — middleware.ts sets Content-Security-Policy-Report-Only
  // with a per-request nonce. Remove this comment once CSP is enforced.
];

const nextConfig = {
  reactStrictMode: true,
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: 'cdn.pump.fun' },
      { protocol: 'https', hostname: 'ipfs.io' },
      { protocol: 'https', hostname: 'gateway.pinata.cloud' },
      { protocol: 'https', hostname: 'raw.githubusercontent.com' },
    ],
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: SECURITY_HEADERS,
      },
    ];
  },
  async redirects() {
    // Permanent redirects (308) from old URLs to new route structure (ROUTE_MAP.md)
    return [
      { source: '/dashboard/scanner', destination: '/app/scanner', permanent: true },
      { source: '/create-token', destination: '/app/create-token', permanent: true },
      { source: '/liquidity', destination: '/app/liquidity', permanent: true },
      { source: '/burn-liquidity', destination: '/app/burn-lp', permanent: true },
      { source: '/ai-research', destination: '/app/ai-research', permanent: true },
      { source: '/subscription', destination: '/app/subscription', permanent: true },
      { source: '/developer', destination: '/developers', permanent: true },
      { source: '/settings', destination: '/app/settings', permanent: true },
    ];
  },
};

module.exports = nextConfig;
