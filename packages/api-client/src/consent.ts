import type { TConsentApplication, TConsentConfig, TConsentDecision } from '@fitpack/contracts';
import { type TApiClient, unwrap } from './client';
import { ApiError } from './errors';

/**
 * Cookie consent transport for the browser apps and mobile (ADR 037): the published
 * configuration for one application (`null` while none is published) and the receipt call.
 * Network and server errors reject, so callers fail closed.
 */
export const createConsentTransport = (client: TApiClient, app: TConsentApplication) => ({
  loadConfiguration: async (): Promise<TConsentConfig | null> => {
    const { data, error, response } = await client.GET('/v1/privacy/cookies/configuration', {
      params: { query: { app } },
    });
    if (response.status === 404) return null;
    if (!response.ok || error !== undefined || !data) throw new ApiError(response.status, error);
    return data as unknown as TConsentConfig;
  },
  recordConsent: (input: {
    revisionId: string;
    decision: TConsentDecision;
    choices: Record<string, boolean>;
    consentId: string;
  }) =>
    unwrap(
      client.POST('/v1/privacy/cookies/consent', {
        body: { ...input, app },
      }),
    ),
});
