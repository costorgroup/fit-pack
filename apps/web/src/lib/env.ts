/** Server-side configuration for the marketing website. */
export const siteEnv = {
  // `||`: an unset Docker build argument arrives as an empty string.
  siteUrl: process.env.WEBSITE_PUBLIC_URL || 'http://localhost:3000',
  webAppUrl: process.env.WEB_APP_PUBLIC_URL || 'http://localhost:3001',
  apiInternalUrl: process.env.API_INTERNAL_URL ?? 'http://localhost:4000/v1',
  indexable: process.env.SITE_INDEXABLE === 'true',
  /** City whose published prices and menu the public pages show (launch city by default). */
  defaultCity: process.env.WEBSITE_DEFAULT_CITY ?? 'kragujevac',
} as const;
