import { createApiClient, type TPublicBrand } from './client';

/**
 * Server-side helper for Next.js layouts: loads public brand settings, returning `null`
 * (so callers fall back to bundled defaults) if the API is unreachable at build time.
 */
export const fetchPublicBrand = async (
  baseUrl: string,
  init?: RequestInit & { next?: { revalidate?: number; tags?: string[] } },
): Promise<TPublicBrand | null> => {
  const client = createApiClient({
    baseUrl,
    fetch: (input) => fetch(input, init as RequestInit),
  });
  try {
    const { data } = await client.GET('/v1/public/brand');
    return data ?? null;
  } catch {
    return null;
  }
};
