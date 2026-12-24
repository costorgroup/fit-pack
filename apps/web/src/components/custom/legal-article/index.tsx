'use client';

import { Alert, Badge, LegalMarkdown } from '@fitpack/ui-web';
import Link from 'next/link';
import { longDate } from '@/lib/i18n/dates';
import { useHref, useSiteLocale, useText } from '../locale-provider';
import { TEXT } from './data';
import { SArticle, SMeta, SVersions } from './styles';
import type { TLegalArticleProps, TLegalHistoryProps } from './types';

const useLegalText = () => {
  const locale = useSiteLocale();
  return {
    text: useText(TEXT),
    href: useHref(),
    date: (iso: string | null) => (iso ? longDate(iso, locale) : '—'),
  };
};

/**
 * A published legal document. With nothing published it says so plainly: no placeholder
 * text is ever shown as if it were in force.
 */
export const LegalArticle = ({
  document,
  fallbackTitle,
  historyHref,
  currentHref,
}: TLegalArticleProps) => {
  const { text, href, date } = useLegalText();
  if (!document) {
    return (
      <SArticle>
        <h1>{fallbackTitle}</h1>
        <Alert tone="warning" title={text.missingTitle}>
          {text.missingBody}
        </Alert>
      </SArticle>
    );
  }
  const superseded = document.status === 'SUPERSEDED';
  return (
    <SArticle>
      <h1>{document.title}</h1>
      <SMeta>
        {text.version} {document.versionLabel} · {text.inForceFrom} {date(document.effectiveAt)}
        {superseded && ` ${text.until} ${date(document.supersededAt)}`} ·{' '}
        <Link href={href(historyHref)}>{text.earlier}</Link>
      </SMeta>
      {text.serbianOnly && <Alert tone="info">{text.serbianOnly}</Alert>}
      {superseded && (
        <Alert tone="info" title={text.superseded}>
          {currentHref ? <Link href={href(currentHref)}>{text.seeCurrent}</Link> : null}
        </Alert>
      )}
      {document.pendingLegalReview && (
        <Alert tone="warning" title={text.draftTitle}>
          {text.draftBody}
        </Alert>
      )}
      <LegalMarkdown content={document.content} />
    </SArticle>
  );
};

/** Every version that has been in force, newest first (immutable). */
export const LegalHistory = ({ title, versions, slug }: TLegalHistoryProps) => {
  const { text, href, date } = useLegalText();
  return (
    <SArticle>
      <h1>
        {title}: {text.versions}
      </h1>
      <SMeta>
        {text.immutable} <Link href={href(`/${slug}`)}>{text.current}</Link>
      </SMeta>
      {versions.length === 0 ? (
        <SMeta>{text.none}</SMeta>
      ) : (
        <SVersions>
          {versions.map((v) => (
            <li key={v.id}>
              <Link href={href(`/legal/${slug}/versions/${v.id}`)}>
                {text.version} {v.versionLabel}
              </Link>
              <span>
                {date(v.effectiveAt)}
                {v.supersededAt ? ` – ${date(v.supersededAt)}` : ''}
              </span>
              {v.status === 'ACTIVE' && <Badge tone="success">{text.inForce}</Badge>}
            </li>
          ))}
        </SVersions>
      )}
    </SArticle>
  );
};
