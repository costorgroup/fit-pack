'use client';

import { SAside, SFilters, SPills } from './styles';
import type { TFilterRowProps } from './types';

/** The one line of filters above the menu and the prices. */
export const FilterRow = ({ pills, aside, select }: TFilterRowProps) => (
  <SFilters>
    {pills && <SPills>{pills}</SPills>}
    <SAside>
      {aside}
      {select}
    </SAside>
  </SFilters>
);
