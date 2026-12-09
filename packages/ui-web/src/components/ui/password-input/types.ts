import type { TInputProps } from '../input/types';

export type TPasswordInputProps = Omit<TInputProps, 'type' | 'endAdornment'> & {
  /** Accessible names of the visibility toggle. */
  showLabel?: string;
  hidePasswordLabel?: string;
};
