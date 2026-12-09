import type { ReactNode } from 'react';
import type { TextInputProps } from 'react-native';

export type TInputProps = TextInputProps & {
  label: string;
  hint?: string;
  error?: string;
  /** Inside the box, before the text (icon, "+381"). */
  startAdornment?: ReactNode;
  /** Inside the box, after the text (unit, show-password button). */
  endAdornment?: ReactNode;
  /** Shown next to the label, e.g. a character counter. */
  aside?: string;
};
