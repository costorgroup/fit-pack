import { createApiClient, type TPublicFeatures } from './client';

/** What the sign-in pages show while the API cannot be asked: everything on. */
const OPEN: TPublicFeatures = { registrationEnabled: true };

/**
 * Server-side helper for Next.js pages: the public feature switches (ADR 033). If the API is
 * unreachable it returns `OPEN`, so the pages behave as before; the API still enforces each
 * switch on its own.
 */
export const fetchPublicFeatures = async (
  baseUrl: string,
  init?: RequestInit & { next?: { revalidate?: number; tags?: string[] } },
): Promise<TPublicFeatures> => {
  const client = createApiClient({
    baseUrl,
    fetch: (input) => fetch(input, init as RequestInit),
  });
  try {
    const { data } = await client.GET('/v1/public/features');
    return data ?? OPEN;
  } catch {
    return OPEN;
  }
};
