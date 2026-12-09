import type { InputHTMLAttributes, ReactNode } from 'react';

export type TCheckboxProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'id'> & {
  label: ReactNode;
  id?: string;
  error?: string;
};
