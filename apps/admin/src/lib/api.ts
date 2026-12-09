'use client';

import { createApiClient, createCookieRefresher } from '@fitpack/api-client';
import { publicEnv } from './env';

export const SESSION_EXPIRED_EVENT = 'fp:admin-session-expired';

/** Staff console client: separate cookies from the customer app (ADR 003). */
export const api = createApiClient({
  baseUrl: publicEnv.apiUrl,
  client: 'admin',
  credentials: 'include',
  refresh: createCookieRefresher(publicEnv.apiUrl, 'admin'),
  onSessionExpired: () => {
    if (typeof window !== 'undefined') window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
  },
});
