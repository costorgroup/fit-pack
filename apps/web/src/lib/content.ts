import 'server-only';
import {
  createApiClient,
  type TFaqEntry,
  type TPublicPage,
  type TPublicTestimonial,
} from '@fitpack/api-client';
import { localFaq, localPage, localTestimonials } from './i18n/content';
import { getLocale } from './i18n/server';
import { siteEnv } from './env';

/** Published CMS content, in the language of the page, cached for 5 minutes. Missing or unpublished → null. */
const client = createApiClient({
  baseUrl: siteEnv.apiInternalUrl,
  fetch: (input) =>
    fetch(input, { next: { revalidate: 300, tags: ['public-content'] } } as RequestInit),
});

export const getPage = async (slug: string): Promise<TPublicPage | null> => {
  try {
    const { data } = await client.GET('/v1/public/pages/{slug}', { params: { path: { slug } } });
    return localPage(data ?? null, await getLocale());
  } catch {
    return null;
  }
};

export const getPages = async (kind: 'PAGE' | 'LEGAL' | 'BLOG'): Promise<TPublicPage[]> => {
  try {
    const { data } = await client.GET('/v1/public/pages', { params: { query: { kind } } });
    const locale = await getLocale();
    return (data ?? []).map((page) => localPage(page, locale) ?? page);
  } catch {
    return [];
  }
};

export const getFaq = async (): Promise<TFaqEntry[]> => {
  try {
    const { data } = await client.GET('/v1/public/faq');
    return localFaq(data ?? [], await getLocale());
  } catch {
    return [];
  }
};

/** What customers said; an empty list hides the section. */
export const getTestimonials = async () => {
  let list: TPublicTestimonial[] = [];
  try {
    list = (await client.GET('/v1/public/testimonials')).data ?? [];
  } catch {
    // The home page works without them.
  }
  return localTestimonials(list, await getLocale());
};
