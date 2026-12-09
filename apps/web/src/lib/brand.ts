import 'server-only';
import { fetchPublicBrand, type TPublicBrand } from '@fitpack/api-client';
import { DEFAULT_ACCENT_HEX, DEFAULT_COMPANY_NAME } from '@fitpack/theme';
import { cache } from 'react';
import { siteEnv } from './env';

export type TSiteBrand = Pick<
  TPublicBrand,
  'companyName' | 'accentHex' | 'appStoreUrl' | 'playStoreUrl' | 'supportEmail' | 'supportPhone'
>;

const FALLBACK_BRAND: TSiteBrand = {
  companyName: DEFAULT_COMPANY_NAME,
  accentHex: DEFAULT_ACCENT_HEX,
  appStoreUrl: null,
  playStoreUrl: null,
  supportEmail: null,
  supportPhone: null,
};

/** Brand settings with ISR caching; falls back to bundled defaults if the API is unreachable. */
export const getBrand = cache(async (): Promise<TSiteBrand> => {
  const brand = await fetchPublicBrand(siteEnv.apiInternalUrl, {
    next: { revalidate: 300, tags: ['public-brand'] },
  });
  return brand ?? FALLBACK_BRAND;
});
