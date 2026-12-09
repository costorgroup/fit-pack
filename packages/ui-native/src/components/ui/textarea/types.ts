import type { TInputProps } from '../input/types';

export type TTextareaProps = Omit<TInputProps, 'multiline' | 'aside'> & {
  showCount?: boolean;
};
