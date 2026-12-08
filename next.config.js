/** @type {import('next').NextConfig} */

// Security headers moved from vercel.json (Prompt 02, T5) so they apply on
// any host. Values are unchanged; CSP tightening (nonce/allowlist) is phase 09.
const SECURITY_HEADERS = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  {
    key: 'Permissions-Policy',
    value:
      'camera=(), microphone=(), geolocation=(), payment=(), usb=(), bluetooth=(), interest-cohort=()',
  },
  { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains; preload' },
  {
    key: 'Content-Security-Policy',
    value:
      "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; font-src 'self' data:; connect-src 'self' https: wss:; object-src 'none'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'",
  },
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
