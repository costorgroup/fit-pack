import type { NextFunction, Request, Response } from 'express';
import { getClient, usesCookies } from './client-context.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * CSRF defence for cookie-authenticated clients (ADR 003): unsafe requests from `web`/`admin`
 * must come from an allowlisted Origin. Responds with the standard 403 envelope.
 */
export const createOriginCheck =
  (allowedOrigins: readonly string[]) => (req: Request, res: Response, next: NextFunction) => {
    if (SAFE_METHODS.has(req.method) || !usesCookies(getClient(req))) return next();
    const origin = req.header('origin');
    if (origin && allowedOrigins.includes(origin)) return next();
    res.status(403).json({
      statusCode: 403,
      code: 'FORBIDDEN',
      message: 'Zahtev nije dozvoljen sa ove adrese.',
      requestId: req.requestId ?? '',
    });
  };
