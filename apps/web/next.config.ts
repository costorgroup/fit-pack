import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import type { NextConfig } from 'next';

// One .env at the monorepo root (Next only loads env files from the app directory).
const rootEnv = resolve(import.meta.dirname, '../../.env');
if (existsSync(rootEnv)) process.loadEnvFile(rootEnv);

const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
];

const config: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  typedRoutes: true,
  transpilePackages: [
    '@fitpack/api-client',
    '@fitpack/contracts',
    '@fitpack/i18n',
    '@fitpack/theme',
    '@fitpack/ui-web',
    '@fitpack/utils',
  ],
  // Common names for the legal pages lead to the pages in force.
  redirects: async () => [
    { source: '/terms-and-conditions', destination: '/terms', permanent: true },
    { source: '/privacy-policy', destination: '/privacy', permanent: true },
    { source: '/cookie-policy', destination: '/cookies', permanent: true },
  ],
  headers: async () => [
    {
      source: '/:path*',
      headers: [
        ...securityHeaders,
        // Only the production marketing site is indexable.
        ...(process.env.SITE_INDEXABLE === 'true'
          ? []
          : [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }]),
      ],
    },
  ],
};

export default config;
