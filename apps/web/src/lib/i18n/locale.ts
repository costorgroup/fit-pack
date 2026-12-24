import type { Route } from 'next';

/** Serbian lives at the root, English under `/en` (ADR 044). */
export const LOCALES = ['sr', 'en'] as const;
export type TSiteLocale = (typeof LOCALES)[number];
export const DEFAULT_SITE_LOCALE: TSiteLocale = 'sr';

/** Set by `proxy.ts` on every request; pages read it through `getLocale`. */
export const LOCALE_HEADER = 'x-fp-locale';
export const HTML_LANG: Record<TSiteLocale, string> = { sr: 'sr-Latn', en: 'en' };
/** For `Intl`: day before month in both languages. */
export const INTL_LOCALE: Record<TSiteLocale, string> = { sr: 'sr-Latn-RS', en: 'en-GB' };

export const isSiteLocale = (value: unknown): value is TSiteLocale =>
  LOCALES.includes(value as TSiteLocale);

/** `/en/faq` → `en` and `/faq`; any other path is Serbian as it stands. */
export const splitLocale = (pathname: string): { locale: TSiteLocale; path: string } => {
  const match = /^\/en(\/.*)?$/.exec(pathname);
  return match ? { locale: 'en', path: match[1] || '/' } : { locale: 'sr', path: pathname };
};

/** Address of an internal page (with its query or hash) in a language. */
export const localize = (path: string, locale: TSiteLocale): Route =>
  (locale === DEFAULT_SITE_LOCALE ? path : `/en${path === '/' ? '' : path}`) as Route;

/** Both languages of a component's texts; the English one must have the same shape. */
export const defineText = <T>(text: { sr: T; en: NoInfer<T> }): Record<TSiteLocale, T> => text;
