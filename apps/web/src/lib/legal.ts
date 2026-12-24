import 'server-only';
import {
  createApiClient,
  type TLegalDocument,
  type TLegalDocumentSummary,
} from '@fitpack/api-client';
import { siteEnv } from './env';

export const LEGAL_SLUGS = {
  terms: { type: 'TERMS_AND_CONDITIONS', title: { sr: 'Uslovi korišćenja', en: 'Terms of use' } },
  privacy: { type: 'PRIVACY_POLICY', title: { sr: 'Politika privatnosti', en: 'Privacy policy' } },
  cookies: { type: 'COOKIE_POLICY', title: { sr: 'Politika kolačića', en: 'Cookie policy' } },
} as const;
export type TLegalSlug = keyof typeof LEGAL_SLUGS;

export const isLegalSlug = (value: string): value is TLegalSlug => value in LEGAL_SLUGS;

/** Published legal documents, cached for a minute (ISR). Missing → null / empty. */
const client = createApiClient({
  baseUrl: siteEnv.apiInternalUrl,
  fetch: (input) => fetch(input, { next: { revalidate: 60, tags: ['legal'] } } as RequestInit),
});

export const getActiveLegal = async (slug: TLegalSlug): Promise<TLegalDocument | null> => {
  try {
    const { data } = await client.GET('/v1/legal/documents/{type}', {
      params: { path: { type: LEGAL_SLUGS[slug].type } },
    });
    return data ?? null;
  } catch {
    return null;
  }
};

export const getLegalVersions = async (slug: TLegalSlug): Promise<TLegalDocumentSummary[]> => {
  try {
    const { data } = await client.GET('/v1/legal/documents/{type}/versions', {
      params: { path: { type: LEGAL_SLUGS[slug].type } },
    });
    return data ?? [];
  } catch {
    return [];
  }
};

export const getLegalVersion = async (id: string): Promise<TLegalDocument | null> => {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  try {
    const { data } = await client.GET('/v1/legal/documents/versions/{id}', {
      params: { path: { id } },
    });
    return data ?? null;
  } catch {
    return null;
  }
};
