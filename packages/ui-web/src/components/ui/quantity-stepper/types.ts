export type TQuantityStepperProps = {
  /** Accessible name of the group, e.g. "Broj porcija". */
  label: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  /** Visible unit after the number ("porcija", "kom"). */
  unit?: string;
  decreaseLabel?: string;
  increaseLabel?: string;
  disabled?: boolean;
};
