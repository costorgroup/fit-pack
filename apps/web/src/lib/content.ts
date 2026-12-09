import 'server-only';
import { createApiClient, type TFaqEntry, type TPublicPage } from '@fitpack/api-client';
import { siteEnv } from './env';

/** Published CMS content, cached for 5 minutes (ISR). Missing or unpublished → null. */
const client = createApiClient({
  baseUrl: siteEnv.apiInternalUrl,
  fetch: (input) =>
    fetch(input, { next: { revalidate: 300, tags: ['public-content'] } } as RequestInit),
});

export const getPage = async (slug: string): Promise<TPublicPage | null> => {
  try {
    const { data } = await client.GET('/v1/public/pages/{slug}', { params: { path: { slug } } });
    return data ?? null;
  } catch {
    return null;
  }
};

export const getPages = async (kind: 'PAGE' | 'LEGAL' | 'BLOG'): Promise<TPublicPage[]> => {
  try {
    const { data } = await client.GET('/v1/public/pages', { params: { query: { kind } } });
    return data ?? [];
  } catch {
    return [];
  }
};

export const getFaq = async (): Promise<TFaqEntry[]> => {
  try {
    const { data } = await client.GET('/v1/public/faq');
    return data ?? [];
  } catch {
    return [];
  }
};
