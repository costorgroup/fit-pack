'use client';

import { useState } from 'react';
import { ButtonLink, Icon, Input } from '@fitpack/ui-web';
import { routes } from '@/lib/routes';
import { faqCategory } from '@/lib/i18n/content';
import { useHref, useSiteLocale, useText } from '../locale-provider';
import { CATEGORY_ICONS, TEXT } from './data';
import { SCategory, SEmpty, SFaq, SHeader, SHelp, SItem, SItems, STile } from './styles';
import type { TFaqListProps } from './types';

/** "placanje" also finds "Plaćanje": case and Serbian letters do not matter. */
const fold = (text: string) =>
  text.toLowerCase().replaceAll('đ', 'dj').normalize('NFD').replace(/\p{M}/gu, '');

/** Published FAQ grouped by category (managed in admin → Sadržaj sajta), with a search. */
export const FaqList = ({ entries }: TFaqListProps) => {
  const text = useText(TEXT);
  const locale = useSiteLocale();
  const href = useHref();
  const [query, setQuery] = useState('');
  const words = fold(query).split(/\s+/).filter(Boolean);
  const found = entries.filter((e) => {
    const haystack = fold(`${faqCategory(e.category, locale)} ${e.question} ${e.answer}`);
    return words.every((w) => haystack.includes(w));
  });
  const categories = [...new Set(found.map((e) => e.category))];
  return (
    <SFaq>
      <SHeader>
        <h1>{text.title}</h1>
        <p>{text.intro}</p>
        {entries.length > 0 && (
          <Input
            type="search"
            label={text.search}
            hideLabel
            placeholder={text.placeholder}
            startAdornment={<Icon name="search" />}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        )}
      </SHeader>
      <SEmpty role="status">
        {entries.length === 0 && text.soon}
        {entries.length > 0 && found.length === 0 && text.none}
      </SEmpty>
      {categories.map((c) => (
        <SCategory key={c} aria-label={faqCategory(c, locale)}>
          <h2>
            <STile>
              <Icon name={CATEGORY_ICONS[c] ?? 'help'} size={22} />
            </STile>
            {faqCategory(c, locale)}
          </h2>
          <SItems>
            {found
              .filter((e) => e.category === c)
              .map((e) => (
                <SItem key={e.id}>
                  <summary>
                    {e.question}
                    <Icon name="chevronRight" />
                  </summary>
                  <p>{e.answer}</p>
                </SItem>
              ))}
          </SItems>
        </SCategory>
      ))}
      <SHelp aria-labelledby="faq-help">
        <div>
          <h2 id="faq-help">{text.helpTitle}</h2>
          <p>{text.helpBody}</p>
        </div>
        <ButtonLink href={href(routes.contact)} variant="secondary" size="lg">
          {text.contact}
        </ButtonLink>
      </SHelp>
    </SFaq>
  );
};
