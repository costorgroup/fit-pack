import type { InputHTMLAttributes, ReactNode } from 'react';

export type TSwitchProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'id' | 'role'> & {
  label: ReactNode;
  description?: ReactNode;
  id?: string;
};
