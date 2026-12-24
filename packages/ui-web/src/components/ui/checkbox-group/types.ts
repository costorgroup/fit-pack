import type { ReactNode } from 'react';

export type TCheckboxOption = {
  value: string;
  label: ReactNode;
  description?: ReactNode;
  disabled?: boolean;
};

export type TCheckboxGroupProps = {
  legend: string;
  options: readonly TCheckboxOption[];
  value: readonly string[];
  onToggle: (value: string, checked: boolean) => void;
  hint?: ReactNode;
};
