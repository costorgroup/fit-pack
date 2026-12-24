'use client';

import { Icon } from '@fitpack/ui-web';
import { usePathname } from 'next/navigation';
import { HTML_LANG, localize, splitLocale } from '@/lib/i18n/locale';
import { telHref } from '@/lib/tel';
import { HANDSET_PATH } from '../contact-links/data';
import { useSiteLocale, useText } from '../locale-provider';
import { LANGUAGES, TEXT } from './data';
import { SBar, SInner, SLanguages, SMessage, SPhone } from './styles';
import type { TTopBarProps } from './types';

/** Slim line above the header: how we deliver, the phone and the language. */
export const TopBar = ({ phone }: TTopBarProps) => {
  const text = useText(TEXT);
  const locale = useSiteLocale();
  const { path } = splitLocale(usePathname());
  return (
    <SBar>
      <SInner>
        <SMessage $yields={!!phone}>{text.delivery}</SMessage>
        {phone && (
          <SPhone href={telHref(phone)} aria-label={`${text.call} ${phone}`}>
            <Icon path={HANDSET_PATH} size={16} /> {phone}
          </SPhone>
        )}
        <SLanguages aria-label={text.language}>
          {LANGUAGES.map((l) => (
            // A plain link: the whole document changes its language, so it has to load again.
            <a
              key={l.locale}
              href={localize(path, l.locale)}
              hrefLang={HTML_LANG[l.locale]}
              lang={HTML_LANG[l.locale]}
              aria-label={l.name}
              aria-current={l.locale === locale ? 'true' : undefined}
            >
              <span>{l.short}</span>
            </a>
          ))}
        </SLanguages>
      </SInner>
    </SBar>
  );
};
