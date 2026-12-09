import type { CookieOptions, Request, Response } from 'express';
import { type TClient } from '../../common/http/client-context.js';
import { type TIssuedTokens } from './session.service.js';

type TCookieClient = Extract<TClient, 'web' | 'admin'>;

/** Separate names so a customer and a staff login can coexist in one browser (ADR 003). */
export const COOKIE_NAMES: Record<TCookieClient, { access: string; refresh: string }> = {
  web: { access: 'fp_at', refresh: 'fp_rt' },
  admin: { access: 'fp_admin_at', refresh: 'fp_admin_rt' },
};

const base = (secure: boolean): CookieOptions => ({
  httpOnly: true,
  secure,
  sameSite: 'strict',
  // No `domain`: host-only on the API host, never sent to sibling subdomains.
});

export const setAuthCookies = (
  res: Response,
  client: TCookieClient,
  tokens: TIssuedTokens,
  secure: boolean,
) => {
  const names = COOKIE_NAMES[client];
  res.cookie(names.access, tokens.accessToken, {
    ...base(secure),
    path: '/v1',
    expires: tokens.accessTokenExpiresAt,
  });
  res.cookie(names.refresh, tokens.refreshToken, {
    ...base(secure),
    path: '/v1/auth',
    expires: tokens.refreshTokenExpiresAt,
  });
};

export const clearAuthCookies = (res: Response, client: TCookieClient, secure: boolean) => {
  const names = COOKIE_NAMES[client];
  res.clearCookie(names.access, { ...base(secure), path: '/v1' });
  res.clearCookie(names.refresh, { ...base(secure), path: '/v1/auth' });
};

export const readCookie = (req: Request, name: string): string | undefined => {
  const value = (req.cookies as Record<string, unknown> | undefined)?.[name];
  return typeof value === 'string' && value.length > 0 ? value : undefined;
};
