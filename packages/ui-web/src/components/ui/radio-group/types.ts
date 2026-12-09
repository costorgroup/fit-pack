import type { ReactNode } from 'react';

export type TRadioOption = {
  value: string;
  label: ReactNode;
  /** Secondary line (cards variant shows it under the label). */
  description?: ReactNode;
  /** Right-aligned detail in the cards variant, e.g. a price. */
  meta?: ReactNode;
  disabled?: boolean;
};

export type TRadioGroupProps = {
  legend: string;
  name?: string;
  options: readonly TRadioOption[];
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  /** `list`: compact radios. `cards`: large selectable cards (plans, delivery modes). */
  variant?: 'list' | 'cards';
  hint?: ReactNode;
  error?: string;
  hideLegend?: boolean;
};
