'use client';

import { SCaption, SScroll, STable } from './styles';
import type { TTableProps } from './types';

/** Semantic data table that scrolls horizontally on narrow screens. */
export const Table = ({ caption, showCaption = false, children, ...props }: TTableProps) => (
  <SScroll role="region" aria-label={caption} tabIndex={0}>
    <STable {...props}>
      <SCaption $visible={showCaption}>{caption}</SCaption>
      {children}
    </STable>
  </SScroll>
);
