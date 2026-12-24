'use client';

import { SActions, SDescription, SHeader, STitle } from './styles';
import type { TPageHeaderProps } from './types';

/** Title of a page; its main action sits on the right (`actions`, or `PageAction` from inside). */
export const PageHeader = ({ title, description, actions }: TPageHeaderProps) => (
  <SHeader>
    <div>
      <STitle>{title}</STitle>
      {description && <SDescription>{description}</SDescription>}
    </div>
    <SActions data-page-actions>{actions}</SActions>
  </SHeader>
);
