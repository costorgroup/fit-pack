import type { MetadataRoute } from 'next';
import { siteEnv } from '@/lib/env';
import { LOCALES, localize } from '@/lib/i18n/locale';
import { routes } from '@/lib/routes';

// Static marketing routes; meal and blog URLs are added once their CMS data exists (Phase 3/7).
const STATIC_ROUTES = Object.values(routes).filter(
  (r): r is Extract<(typeof routes)[keyof typeof routes], string> => typeof r === 'string',
);

const sitemap = (): MetadataRoute.Sitemap =>
  LOCALES.flatMap((locale) =>
    STATIC_ROUTES.map((path) => ({
      url: new URL(localize(path, locale), siteEnv.siteUrl).toString(),
      changeFrequency: path === '/weekly-menu' ? ('weekly' as const) : ('monthly' as const),
    })),
  );

export default sitemap;
