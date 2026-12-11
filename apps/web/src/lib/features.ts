import { fetchPublicFeatures } from '@fitpack/api-client';
import { cache } from 'react';
import { siteEnv } from './env';
import { externalRoutes } from './routes';

/** Public feature switches (ADR 033); cached pages pick up a change within 30 seconds. */
export const getPublicFeatures = cache(() =>
  fetchPublicFeatures(siteEnv.apiInternalUrl, {
    next: { revalidate: 30, tags: ['public-features'] },
  }),
);

/** Where the sign-up buttons point, or `null` while sign-up is closed (the buttons are hidden). */
export const getRegisterUrl = async () =>
  (await getPublicFeatures()).registrationEnabled ? externalRoutes.register : null;
