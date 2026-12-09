import type { MetadataRoute } from 'next';
import { siteEnv } from '@/lib/env';

const robots = (): MetadataRoute.Robots =>
  siteEnv.indexable
    ? { rules: { userAgent: '*', allow: '/' }, sitemap: `${siteEnv.siteUrl}/sitemap.xml` }
    : { rules: { userAgent: '*', disallow: '/' } };

export default robots;
