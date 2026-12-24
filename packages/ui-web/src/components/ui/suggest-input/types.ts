import type { TInputProps } from '../input/types';

export type TSuggestion = { key: string; label: string; description?: string };

export type TSuggestInputProps<T extends TSuggestion> = Pick<
  TInputProps,
  'label' | 'placeholder' | 'autoComplete' | 'hint' | 'startAdornment'
> & {
  /** Called a moment after the last key; `signal` aborts when more is typed. */
  search: (text: string, signal: AbortSignal) => Promise<readonly T[]>;
  onSelect: (suggestion: T) => void;
  /** Text left in the field after a choice; the label when omitted. */
  textOf?: (suggestion: T) => string;
  texts: { searching: string; empty: string; failed: string };
  minLength?: number;
  delayMs?: number;
};
