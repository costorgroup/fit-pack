import type { TInputProps } from '../input/types';

export type TPasswordInputProps = Omit<TInputProps, 'secureTextEntry' | 'endAdornment'> & {
  showLabel?: string;
  hidePasswordLabel?: string;
};
