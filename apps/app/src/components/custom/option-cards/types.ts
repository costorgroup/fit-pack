import type { ReactNode } from 'react';

export type TOptionCard = {
  value: string;
  label: string;
  description?: ReactNode;
  /** Right-aligned detail, e.g. a price. */
  meta?: ReactNode;
  /** Picture key (`@fitpack/theme` illustrations). */
  illustration?: string;
  /** Custom picture instead of a single illustration. */
  visual?: ReactNode;
  badge?: string;
  disabled?: boolean;
};

export type TOptionCardsProps = {
  legend: string;
  hideLegend?: boolean;
  options: readonly TOptionCard[];
  value: string;
  onChange: (value: string) => void;
};
