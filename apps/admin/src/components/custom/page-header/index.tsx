'use client';

import { SDescription, SHeader, STitle } from './styles';
import type { TPageHeaderProps } from './types';

export const PageHeader = ({ title, description, actions }: TPageHeaderProps) => (
  <SHeader>
    <div>
      <STitle>{title}</STitle>
      {description && <SDescription>{description}</SDescription>}
    </div>
    {actions}
  </SHeader>
);
