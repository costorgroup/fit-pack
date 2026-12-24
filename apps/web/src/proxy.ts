import { basicAuthAllows } from '@fitpack/utils';
import { type NextRequest, NextResponse } from 'next/server';
import { LOCALE_HEADER, splitLocale } from './lib/i18n/locale';

/**
 * Password in front of the whole site while FitPack is not public (ADR 033): set
 * SITE_BASIC_AUTH=user:password on the server; unset leaves the site open (local development).
 * Then the language: `/en/…` shows the same page as `/…` with English texts (ADR 044).
 */
export const proxy = (request: NextRequest) => {
  if (!basicAuthAllows(request.headers.get('authorization'), process.env.SITE_BASIC_AUTH)) {
    return new NextResponse('Potrebna je prijava.', {
      status: 401,
      headers: {
        'WWW-Authenticate': 'Basic realm="FitPack", charset="UTF-8"',
        'Cache-Control': 'no-store',
        'X-Robots-Tag': 'noindex, nofollow',
      },
    });
  }
  const { locale, path } = splitLocale(request.nextUrl.pathname);
  const headers = new Headers(request.headers);
  headers.set(LOCALE_HEADER, locale);
  if (path === request.nextUrl.pathname) return NextResponse.next({ request: { headers } });
  const url = request.nextUrl.clone();
  url.pathname = path;
  return NextResponse.rewrite(url, { request: { headers } });
};
