import type { ReactNode } from 'react';

export type TFilterRowProps = {
  /** Segmented control on the left; scrolls sideways where it does not fit. */
  pills: ReactNode;
  /** A small switch before the select, where the page needs one. */
  aside?: ReactNode;
  /** Select with a hidden label on the right (below the pills on a phone). */
  select: ReactNode;
};
