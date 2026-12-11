export type TPinInputProps = {
  /** Names the whole code (e.g. "Kod iz aplikacije"); each box is announced as "cifra 2 od 6". */
  label: string;
  value: string;
  onChange: (value: string) => void;
  /** Called once every box holds a digit (e.g. to submit right away). */
  onComplete?: (value: string) => void;
  /** Number of boxes (default 6). */
  length?: number;
  /** A dash after every `groupSize` boxes (default 3: "123 – 456"); 0 for none. */
  groupSize?: number;
  id?: string;
  hint?: string;
  error?: string;
  hideLabel?: boolean;
  disabled?: boolean;
  autoFocus?: boolean;
};
