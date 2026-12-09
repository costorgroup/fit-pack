import type { ReactNode } from 'react';

export type TSegmentedOption<TValue extends string> = {
  value: TValue;
  label: ReactNode;
  disabled?: boolean;
};

export type TSegmentedControlProps<TValue extends string> = {
  /** Accessible group name (visually hidden). */
  legend: string;
  options: readonly TSegmentedOption<TValue>[];
  value: TValue;
  onChange: (value: TValue) => void;
  name?: string;
  fullWidth?: boolean;
  className?: string;
};
