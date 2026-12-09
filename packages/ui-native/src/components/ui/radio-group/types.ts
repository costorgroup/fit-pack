export type TRadioOption = {
  value: string;
  label: string;
  description?: string;
  /** Right-aligned detail in the cards variant, e.g. a price. */
  meta?: string;
  disabled?: boolean;
};

export type TRadioGroupProps = {
  legend: string;
  options: readonly TRadioOption[];
  value: string | null;
  onChange: (value: string) => void;
  variant?: 'list' | 'cards';
  error?: string;
};
