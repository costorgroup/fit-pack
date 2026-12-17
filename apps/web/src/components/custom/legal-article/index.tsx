'use client';

import { Alert, Badge, LegalMarkdown } from '@fitpack/ui-web';
import type { Route } from 'next';
import Link from 'next/link';
import { SArticle, SMeta, SVersions } from './styles';
import type { TLegalArticleProps, TLegalHistoryProps } from './types';

const dateFormat = new Intl.DateTimeFormat('sr-Latn-RS', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});
const date = (iso: string | null) => (iso ? dateFormat.format(new Date(iso)) : '—');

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
  if (!document) {
    return (
      <SArticle>
        <h1>{fallbackTitle}</h1>
        <Alert tone="warning" title="Dokument trenutno nije objavljen">
          Važeća verzija ovog dokumenta trenutno nije dostupna. Pokušajte ponovo kasnije ili nam
          pišite preko stranice Kontakt.
        </Alert>
      </SArticle>
    );
  }
  const superseded = document.status === 'SUPERSEDED';
  return (
    <SArticle>
      <h1>{document.title}</h1>
      <SMeta>
        Verzija {document.versionLabel} · na snazi od {date(document.effectiveAt)}
        {superseded && ` do ${date(document.supersededAt)}`} ·{' '}
        <Link href={historyHref}>ranije verzije</Link>
      </SMeta>
      {superseded && (
        <Alert tone="info" title="Ova verzija više nije na snazi">
          {currentHref ? <Link href={currentHref}>Pogledajte važeću verziju.</Link> : null}
        </Alert>
      )}
      {document.pendingLegalReview && (
        <Alert tone="warning" title="Nacrt — čeka pravni pregled">
          Ovaj tekst još nije pravno pregledan.
        </Alert>
      )}
      <LegalMarkdown content={document.content} />
    </SArticle>
  );
};

/** Every version that has been in force, newest first (immutable). */
export const LegalHistory = ({ title, versions, slug }: TLegalHistoryProps) => (
  <SArticle>
    <h1>{title}: verzije</h1>
    <SMeta>
      Svaka objavljena verzija ostaje dostupna neizmenjena.{' '}
      <Link href={`/${slug}` as Route}>Važeća verzija</Link>
    </SMeta>
    {versions.length === 0 ? (
      <SMeta>Još nijedna verzija nije objavljena.</SMeta>
    ) : (
      <SVersions>
        {versions.map((v) => (
          <li key={v.id}>
            <Link href={`/legal/${slug}/versions/${v.id}` as Route}>Verzija {v.versionLabel}</Link>
            <span>
              {date(v.effectiveAt)}
              {v.supersededAt ? ` – ${date(v.supersededAt)}` : ''}
            </span>
            {v.status === 'ACTIVE' && <Badge tone="success">Na snazi</Badge>}
          </li>
        ))}
      </SVersions>
    )}
  </SArticle>
);
