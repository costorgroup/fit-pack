'use client';

import { Alert } from '@fitpack/ui-web';
import { parseMarkdown, type TInline } from '@fitpack/utils';
import type { ReactNode } from 'react';
import { SArticle, SLead, SMeta } from './styles';
import type { TCmsArticleProps } from './types';

const inline = (parts: TInline[]): ReactNode[] =>
  parts.map((p, i) => {
    if (p.type === 'strong') return <strong key={i}>{p.value}</strong>;
    if (p.type === 'em') return <em key={i}>{p.value}</em>;
    if (p.type === 'link') {
      const external = p.href.startsWith('http');
      return (
        <a
          key={i}
          href={p.href}
          {...(external ? { rel: 'noopener noreferrer', target: '_blank' } : {})}
        >
          {p.value}
        </a>
      );
    }
    return p.value;
  });

const dateFormat = new Intl.DateTimeFormat('sr-Latn-RS', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});

/** A CMS page rendered from the safe Markdown subset (no raw HTML from content). */
export const CmsArticle = ({ page, fallbackTitle, showMeta = true }: TCmsArticleProps) => {
  if (!page) {
    return (
      <SArticle>
        <h1>{fallbackTitle}</h1>
        <SLead>Ovaj sadržaj uskoro objavljujemo.</SLead>
      </SArticle>
    );
  }
  return (
    <SArticle>
      <h1>{page.title}</h1>
      {page.summary && <SLead>{page.summary}</SLead>}
      {page.pendingLegalReview && (
        <Alert tone="warning" title="Nacrt — čeka pravni pregled">
          Ovaj tekst još nije pravno pregledan i ne predstavlja važeće uslove.
        </Alert>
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
      {showMeta && (
        <SMeta>
          Verzija {page.version} · objavljeno {dateFormat.format(new Date(page.publishedAt))}
        </SMeta>
      )}
    </SArticle>
  );
};
