import { formatLocalDate } from '@fitpack/contracts';
import { INTL_LOCALE, type TSiteLocale } from './locale';

/** "26. decembar 2026." / "26 December 2026" */
export const longDate = (iso: string, locale: TSiteLocale) =>
  new Intl.DateTimeFormat(INTL_LOCALE[locale], {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date(iso));

/** "sub 26.12." / "Sat 26 Dec" for a business date, with no time-zone shift. */
export const dayLabel = (date: string, locale: TSiteLocale) =>
  locale === 'sr'
    ? formatLocalDate(date)
    : new Intl.DateTimeFormat(INTL_LOCALE.en, {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        timeZone: 'UTC',
      })
        .format(new Date(`${date}T00:00:00Z`))
        .replace(',', '');
