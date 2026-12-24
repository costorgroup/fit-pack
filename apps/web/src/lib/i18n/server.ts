import 'server-only';
import type { Metadata } from 'next';
import { headers } from 'next/headers';
import {
  DEFAULT_SITE_LOCALE,
  HTML_LANG,
  isSiteLocale,
  LOCALE_HEADER,
  localize,
  type TSiteLocale,
} from './locale';

/** Language of the current request. */
export const getLocale = async (): Promise<TSiteLocale> => {
  const value = (await headers()).get(LOCALE_HEADER);
  return isSiteLocale(value) ? value : DEFAULT_SITE_LOCALE;
};

type TPageText = { title: string; description: string };

/** Title, description and the addresses of both language versions, for search engines. */
export const pageMetadata = async (
  path: string,
  text: Record<TSiteLocale, TPageText>,
): Promise<Metadata> => {
  const locale = await getLocale();
  return {
    ...text[locale],
    alternates: {
      canonical: localize(path, locale),
      languages: {
        [HTML_LANG.sr]: localize(path, 'sr'),
        [HTML_LANG.en]: localize(path, 'en'),
        'x-default': localize(path, 'sr'),
      },
    },
  };
};
