import type { ReactNode } from 'react';

export type TOptionCard = {
  value: string;
  label: string;
  description?: string;
  meta?: string;
  /** Picture key (`@fitpack/theme`). */
  illustration?: string;
  visual?: ReactNode;
  badge?: string;
  disabled?: boolean;
};

export type TOptionCardsProps = {
  legend: string;
  options: readonly TOptionCard[];
  value: string;
  onChange: (value: string) => void;
};
