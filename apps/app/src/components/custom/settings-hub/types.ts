import type { TIconName } from '@fitpack/theme';
import type { Route } from 'next';

export type TSettingsLink = {
  key: string;
  label: string;
  icon: TIconName;
  /** More words the search finds this row by (what is on its page). */
  keywords: string;
  href: Route;
};

export type TSettingsLinkGroup = { title: string; items: TSettingsLink[] };
