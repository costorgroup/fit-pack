import 'server-only';
import {
  createApiClient,
  type TCity,
  type TDeliveryZone,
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

/** What the public list has; ingredient counts are for admin only. */
export type TPublicAllergen = { code: string; label: string; description: string | null };

/** The 14 allergens of the regulation, in its order. */
export const getAllergens = async (): Promise<TPublicAllergen[]> => {
  try {
    const { data } = await client.GET('/v1/public/allergens');
    return data ?? [];
  } catch {
    return [];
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

/** Outlines of the zones we deliver to in a city (GeoJSON), with the extra price of each. */
export const getDeliveryZones = async (city: string): Promise<TDeliveryZone[]> => {
  try {
    const { data } = await client.GET('/v1/public/delivery-zones', { params: { query: { city } } });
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
