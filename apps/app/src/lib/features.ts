import { fetchPublicFeatures } from '@fitpack/api-client';
import { serverEnv } from './env';

/** Public feature switches (ADR 033), fresh on every request: an admin change applies at once. */
export const getPublicFeatures = () =>
  fetchPublicFeatures(serverEnv.apiInternalUrl, { cache: 'no-store' });
