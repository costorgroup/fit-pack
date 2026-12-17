import type { ReactNode } from 'react';

export type TAuthHighlight = {
  /** 24×24 stroke path. */
  icon: string;
  title: string;
  text: string;
};

export type TAuthLayoutProps = {
  companyName: string;
  suffix?: string;
  /** Changes on navigation; the form area animates in when it does. */
  pathname: string;
  headline: string;
  description: string;
  highlights: readonly TAuthHighlight[];
  /** Decorative illustration in the brand panel. */
  showcase?: ReactNode;
  /** Small print under the form. */
  footnote?: ReactNode;
  /** Shows a cookie settings button next to the theme button (pages without a footer). */
  onCookieSettings?: () => void;
  children: ReactNode;
};
