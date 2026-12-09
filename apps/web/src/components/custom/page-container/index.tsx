'use client';

import { SContainer } from './styles';
import type { TPageContainerProps } from './types';

export const PageContainer = ({ children }: TPageContainerProps) => (
  <SContainer>{children}</SContainer>
);
