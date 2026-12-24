import type { TCity } from '@fitpack/api-client';

export type TCitySwitcherProps = {
  cities: TCity[];
  /** Slug of the city shown on the page. */
  current: string;
  /** Page path the links keep, e.g. `/meal-plans`. */
  path: string;
};
