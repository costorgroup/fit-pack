import type { ReactNode } from 'react';

export type TFieldProps = {
  label: string;
  hint?: string;
  error?: string;
  /** Right side of the label row (e.g. "12/200"). */
  aside?: string;
  children: ReactNode;
};
