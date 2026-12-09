import { fetchPublicBrand } from '@fitpack/api-client';
import { DEFAULT_ACCENT_HEX, DEFAULT_COMPANY_NAME } from '@fitpack/theme';
import { cache } from 'react';
import { serverEnv } from './env';

/** Brand settings for the layout; bundled defaults if the API is unreachable. */
export const getBrand = cache(async () => {
  const brand = await fetchPublicBrand(serverEnv.apiInternalUrl, {
    next: { revalidate: 300, tags: ['public-brand'] },
  });
  return {
    companyName: brand?.companyName ?? DEFAULT_COMPANY_NAME,
    accentHex: brand?.accentHex ?? DEFAULT_ACCENT_HEX,
  };
});
