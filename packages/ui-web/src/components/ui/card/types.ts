import type { HTMLAttributes } from 'react';

export type TCardPadding = 'sm' | 'md' | 'lg';
export type TCardRadius = 'md' | 'lg' | 'xl';

export type TCardProps = HTMLAttributes<HTMLElement> & {
  as?: 'div' | 'section' | 'article' | 'li';
  padding?: TCardPadding;
  /**
   * Defaults to a radius matched to the padding (sm → md, md → lg, lg → xl) so that
   * parent cards are rounder than the controls and cards nested inside them.
   */
  radius?: TCardRadius;
  /** Floating surface (popovers, auth panels). Plain cards still get a soft resting shadow. */
  elevated?: boolean;
  /** Tinted, shadowless panel for grouping inside another card. */
  muted?: boolean;
};
