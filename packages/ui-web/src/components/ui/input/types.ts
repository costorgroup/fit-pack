import type { InputHTMLAttributes, ReactNode } from 'react';

export type TInputProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'id' | 'size'> & {
  label: string;
  id?: string;
  hint?: ReactNode;
  /** Inline validation message; marks the field invalid when present. */
  error?: string;
  /** Visually hide the label (e.g. a search field with a visible icon). */
  hideLabel?: boolean;
  /** Decorative or interactive content inside the field, before the text (icon, "+381"). */
  startAdornment?: ReactNode;
  /** Content after the text (unit like "g", a clear or show-password button). */
  endAdornment?: ReactNode;
};
