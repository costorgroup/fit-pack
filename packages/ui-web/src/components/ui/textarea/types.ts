import type { ReactNode, TextareaHTMLAttributes } from 'react';

export type TTextareaProps = Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'id'> & {
  label: string;
  id?: string;
  hint?: ReactNode;
  error?: string;
  /** Shows "used / max" next to the label when `maxLength` is set. Default true. */
  showCount?: boolean;
};
