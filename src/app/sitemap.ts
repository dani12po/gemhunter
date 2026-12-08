import type { MetadataRoute } from 'next';

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL ?? 'https://gemhunter.app';

  // Only public marketing routes — dApp routes are disallowed in robots.ts
  const marketingRoutes = [
    { path: '/', priority: 1.0 },
    { path: '/pricing', priority: 0.8 },
    { path: '/developers', priority: 0.8 },
    { path: '/security', priority: 0.7 },
    { path: '/legal/terms', priority: 0.5 },
    { path: '/legal/privacy', priority: 0.5 },
    { path: '/legal/risk', priority: 0.5 },
  ];

  return marketingRoutes.map(({ path, priority }) => ({
    url: `${baseUrl}${path}`,
    lastModified: new Date(),
    changeFrequency: 'weekly' as const,
    priority,
  }));
}
