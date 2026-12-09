import type { ReactNode, SelectHTMLAttributes } from 'react';

export type TSelectOption = { value: string; label: string; disabled?: boolean };

export type TSelectProps = Omit<SelectHTMLAttributes<HTMLSelectElement>, 'id' | 'children'> & {
  label: string;
  id?: string;
  hint?: ReactNode;
  error?: string;
  options: readonly TSelectOption[];
  /** Disabled first option shown while nothing is chosen. */
  placeholder?: string;
};
