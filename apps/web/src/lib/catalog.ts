import 'server-only';
import {
  createApiClient,
  type TCity,
  type TProgram,
  type TPublicMenu,
  type TPublicPlans,
} from '@fitpack/api-client';
import { siteEnv } from './env';

/** Published content is cached for 5 minutes (ISR); stale pages never expose personal data. */
const client = createApiClient({
  baseUrl: siteEnv.apiInternalUrl,
  fetch: (input) =>
    fetch(input, { next: { revalidate: 300, tags: ['public-catalog'] } } as RequestInit),
});

export const getPublicPlans = async (city = siteEnv.defaultCity): Promise<TPublicPlans | null> => {
  try {
    const { data } = await client.GET('/v1/public/plans', { params: { query: { city } } });
    return data ?? null;
  } catch {
    return null;
  }
};

export const getPublicMenu = async (city = siteEnv.defaultCity): Promise<TPublicMenu | null> => {
  try {
    const { data } = await client.GET('/v1/public/menus', { params: { query: { city } } });
    return data ?? null;
  } catch {
    return null;
  }
};

/** Diets on offer, in display order (for the menu switch). */
export const getPublicPrograms = async (): Promise<TProgram[]> => {
  try {
    const { data } = await client.GET('/v1/public/programs');
    return data ?? [];
  } catch {
    return [];
  }
};

/** Cities that currently deliver (for the city switcher). */
export const getPublicCities = async (): Promise<TCity[]> => {
  try {
    const { data } = await client.GET('/v1/public/cities');
    return data ?? [];
  } catch {
    return [];
  }
};

/** The `?grad=` city if it is live, otherwise the site's default city. */
export const resolveCity = async (requested: string | string[] | undefined) => {
  const cities = await getPublicCities();
  const slug = typeof requested === 'string' ? requested : undefined;
  const current = cities.find((c) => c.slug === slug)?.slug ?? siteEnv.defaultCity;
  return { cities, current };
};
