'use client';

import { LocaleProvider } from '@fitpack/ui-web';
import type { Route } from 'next';
import { createContext, type ReactNode, useContext } from 'react';
import { DEFAULT_SITE_LOCALE, localize, type TSiteLocale } from '@/lib/i18n/locale';

const SiteLocaleContext = createContext<TSiteLocale>(DEFAULT_SITE_LOCALE);

/** Language of the page for the client components (the server uses `getLocale`). */
export const SiteLocaleProvider = ({
  locale,
  children,
}: {
  locale: TSiteLocale;
  children: ReactNode;
}) => (
  <SiteLocaleContext value={locale}>
    <LocaleProvider locale={locale === 'en' ? 'en' : 'sr-Latn-RS'}>{children}</LocaleProvider>
  </SiteLocaleContext>
);

export const useSiteLocale = () => useContext(SiteLocaleContext);

/** Texts of the component in the language of the page. */
export const useText = <T,>(text: Record<TSiteLocale, T>): T => text[useSiteLocale()];

/** Turns an internal path into its address in the language of the page. */
export const useHref = (): ((path: string) => Route) => {
  const locale = useSiteLocale();
  return (path) => localize(path, locale);
};
