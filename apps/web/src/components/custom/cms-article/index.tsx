'use client';

import { Alert } from '@fitpack/ui-web';
import { parseMarkdown } from '@fitpack/utils';
import { longDate } from '@/lib/i18n/dates';
import { defineText } from '@/lib/i18n/locale';
import { useSiteLocale, useText } from '../locale-provider';
import { inline } from '../rich-text';
import { SArticle, SLead, SMeta } from './styles';
import type { TCmsArticleProps } from './types';

const TEXT = defineText({
  sr: {
    soon: 'Ovaj sadržaj uskoro objavljujemo.',
    draftTitle: 'Nacrt — čeka pravni pregled',
    draftBody: 'Ovaj tekst još nije pravno pregledan i ne predstavlja važeće uslove.',
    serbianOnly: '',
    version: (version: number, date: string) => `Verzija ${version} · objavljeno ${date}`,
  },
  en: {
    soon: 'This content is coming soon.',
    draftTitle: 'Draft: waiting for legal review',
    draftBody: 'This text has not been legally reviewed yet and does not set out valid terms.',
    serbianOnly: 'This text is available only in Serbian.',
    version: (version, date) => `Version ${version} · published ${date}`,
  },
});

/** A CMS page rendered from the safe Markdown subset (no raw HTML from content). */
export const CmsArticle = ({
  page,
  fallbackTitle,
  showMeta = true,
  showTitle = true,
}: TCmsArticleProps) => {
  const text = useText(TEXT);
  const locale = useSiteLocale();
  if (!page) {
    return (
      <SArticle>
        {showTitle && <h1>{fallbackTitle}</h1>}
        <SLead>{text.soon}</SLead>
      </SArticle>
    );
  }
  return (
    <SArticle>
      {showTitle && <h1>{page.title}</h1>}
      {showTitle && page.summary && <SLead>{page.summary}</SLead>}
      {page.pendingLegalReview && (
        <Alert tone="warning" title={text.draftTitle}>
          {text.draftBody}
        </Alert>
      )}
      {showMeta && !page.bodyEn && text.serbianOnly && (
        <Alert tone="info">{text.serbianOnly}</Alert>
      )}
      {parseMarkdown(page.body).map((block, i) => {
        if (block.type === 'ul') {
          return (
            <ul key={i}>
              {block.items.map((item, j) => (
                <li key={j}>{inline(item)}</li>
              ))}
            </ul>
          );
        }
        const Tag = block.type;
        return <Tag key={i}>{inline(block.inline)}</Tag>;
      })}
      {showMeta && <SMeta>{text.version(page.version, longDate(page.publishedAt, locale))}</SMeta>}
    </SArticle>
  );
};
