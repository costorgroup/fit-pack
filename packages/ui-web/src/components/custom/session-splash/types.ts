import type { ReactNode } from 'react';

export type TSessionSplashProps = {
  companyName: string;
  /** Small label after the name, e.g. "Admin". */
  suffix?: string;
  /** Announced to screen readers while waiting (default "Učitavanje…"). */
  label?: string;
  /** Replaces the spinner, e.g. an error message with a retry button. */
  children?: ReactNode;
};
