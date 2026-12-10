import { basicAuthAllows } from '@fitpack/utils';
import { type NextRequest, NextResponse } from 'next/server';

/**
 * Password in front of the whole site while FitPack is not public (ADR 033). Set
 * SITE_BASIC_AUTH=user:password on the server; unset leaves the site open (local development).
 */
export const proxy = (request: NextRequest) => {
  if (basicAuthAllows(request.headers.get('authorization'), process.env.SITE_BASIC_AUTH)) {
    return NextResponse.next();
  }
  return new NextResponse('Potrebna je prijava.', {
    status: 401,
    headers: {
      'WWW-Authenticate': 'Basic realm="FitPack", charset="UTF-8"',
      'Cache-Control': 'no-store',
      'X-Robots-Tag': 'noindex, nofollow',
    },
  });
};
