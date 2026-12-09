import { createApiClient } from '@fitpack/api-client';
import { getActivePerson, PERSON_HEADER } from './active-person';
import { mobileEnv } from './env';
import { secureSession } from './secure-session';

type TSessionListener = () => void;
let onExpired: TSessionListener = () => undefined;

/** Lets the AuthProvider react when a refresh fails (session over). */
export const setSessionExpiredListener = (listener: TSessionListener) => {
  onExpired = listener;
};

/** Rotates the refresh token held in secure storage (ADR 003: body transport, no cookies). */
export const refreshSession = async (): Promise<boolean> => {
  const refreshToken = await secureSession.getRefreshToken();
  if (!refreshToken) return false;
  const response = await fetch(`${mobileEnv.apiUrl.replace(/\/+$/, '')}/auth/refresh`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-fp-client': 'mobile' },
    body: JSON.stringify({ refreshToken }),
  });
  if (!response.ok) {
    if (response.status === 401) await secureSession.clear();
    return false;
  }
  const body = (await response.json()) as { accessToken?: string; refreshToken?: string };
  if (!body.accessToken || !body.refreshToken) return false;
  await secureSession.save({ accessToken: body.accessToken, refreshToken: body.refreshToken });
  return true;
};

/** Native clients authenticate with bearer tokens from secure storage (no cookies). */
export const api = createApiClient({
  baseUrl: mobileEnv.apiUrl,
  client: 'mobile',
  getAccessToken: secureSession.getAccessToken,
  refresh: refreshSession,
  onSessionExpired: () => onExpired(),
});

// Household routes act for the chosen person (ADR 019); other routes ignore the header.
api.use({
  onRequest({ request }) {
    const person = getActivePerson();
    if (person) request.headers.set(PERSON_HEADER, person);
    return request;
  },
});
