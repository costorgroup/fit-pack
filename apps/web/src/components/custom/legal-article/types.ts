import type { TLegalDocument, TLegalDocumentSummary } from '@fitpack/api-client';
import type { Route } from 'next';

export type TLegalArticleProps = {
  document: TLegalDocument | null;
  /** Shown when no version is published. */
  fallbackTitle: string;
  historyHref: Route;
  /** For an earlier version: link to the one in force. */
  currentHref?: Route;
};

export type TLegalHistoryProps = {
  title: string;
  versions: TLegalDocumentSummary[];
  /** `terms` | `privacy` | `cookies`: links are built from it (functions cannot cross to the client). */
  slug: string;
};
