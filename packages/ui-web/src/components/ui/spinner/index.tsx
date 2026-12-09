'use client';

import { SSpinner, SVisuallyHidden } from './styles';
import type { TSpinnerProps } from './types';

export const Spinner = ({ label = 'Učitavanje…', size = 24 }: TSpinnerProps) => (
  <span role="status">
    <SSpinner $size={size} aria-hidden="true" />
    <SVisuallyHidden>{label}</SVisuallyHidden>
  </span>
);
