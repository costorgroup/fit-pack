import type { TLegalDocument, TLegalDocumentSummary } from '@fitpack/api-client';

export type TLegalArticleProps = {
  document: TLegalDocument | null;
  /** Shown when no version is published. */
  fallbackTitle: string;
  /** Path without the language prefix. */
  historyHref: string;
  /** For an earlier version: link to the one in force. */
  currentHref?: string;
};

export type TLegalHistoryProps = {
  title: string;
  versions: TLegalDocumentSummary[];
  /** `terms` | `privacy` | `cookies`: links are built from it (functions cannot cross to the client). */
  slug: string;
};
