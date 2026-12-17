'use client';

import { createApiClient, createCookieRefresher } from '@fitpack/api-client';
import { getActivePerson, PERSON_HEADER } from './active-person';
import { publicEnv } from './env';

export const SESSION_EXPIRED_EVENT = 'fp:session-expired';
/** Any API answer LEGAL_ACCEPTANCE_REQUIRED: the legal gate re-checks (ADR 037). */
export const LEGAL_REQUIRED_EVENT = 'fp:legal-required';

/** Browser API client: httpOnly cookies on the API host, refresh-and-retry once (ADR 003). */
export const api = createApiClient({
  baseUrl: publicEnv.apiUrl,
  client: 'web',
  credentials: 'include',
  refresh: createCookieRefresher(publicEnv.apiUrl, 'web'),
  onSessionExpired: () => {
    if (typeof window !== 'undefined') window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
  },
});

// Household routes act for the chosen person (ADR 019); other routes ignore the header.
api.use({
  onRequest({ request }) {
    const person = getActivePerson();
    if (person) request.headers.set(PERSON_HEADER, person);
    return request;
  },
});

// Updated terms published while the app is open: tell the legal gate (session stays valid).
api.use({
  async onResponse({ response }) {
    if (response.status === 403 && typeof window !== 'undefined') {
      const body = (await response
        .clone()
        .json()
        .catch(() => null)) as { code?: string } | null;
      if (body?.code === 'LEGAL_ACCEPTANCE_REQUIRED') {
        window.dispatchEvent(new Event(LEGAL_REQUIRED_EVENT));
      }
    }
    return response;
  },
});
