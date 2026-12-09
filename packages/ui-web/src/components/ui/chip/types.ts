import type { ButtonHTMLAttributes, ReactNode } from 'react';

export type TChipProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'onChange'> & {
  /** Toggle chips (filters, diet tags) expose `aria-pressed`; omit for plain action chips. */
  selected?: boolean;
  onSelectedChange?: (selected: boolean) => void;
  icon?: ReactNode;
};
