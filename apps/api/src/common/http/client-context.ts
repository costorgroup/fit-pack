import type { Request } from 'express';

export const CLIENT_HEADER = 'x-fp-client';
export const CLIENTS = ['web', 'admin', 'mobile'] as const;
export type TClient = (typeof CLIENTS)[number];

/** Identifies the first-party client. Unknown/missing → null (bearer-only, no cookies). */
export const getClient = (req: Request): TClient | null => {
  const value = req.header(CLIENT_HEADER);
  return (CLIENTS as readonly string[]).includes(value ?? '') ? (value as TClient) : null;
};

export const usesCookies = (client: TClient | null): client is 'web' | 'admin' =>
  client === 'web' || client === 'admin';
