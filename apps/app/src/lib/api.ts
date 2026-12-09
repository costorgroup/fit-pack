'use client';

import { createApiClient, createCookieRefresher } from '@fitpack/api-client';
import { getActivePerson, PERSON_HEADER } from './active-person';
import { publicEnv } from './env';

export const SESSION_EXPIRED_EVENT = 'fp:session-expired';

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
