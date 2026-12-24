import type { TPublicPage } from '@fitpack/api-client';

export type TCmsArticleProps = {
  page: TPublicPage | null;
  /** Shown when the page is not published yet. */
  fallbackTitle: string;
  /** Version and publication line (off for generated pages such as contact). */
  showMeta?: boolean;
  /** Off when the page around it already has the title. */
  showTitle?: boolean;
};
