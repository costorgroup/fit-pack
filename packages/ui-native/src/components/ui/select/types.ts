export type TSelectOption = { value: string; label: string; disabled?: boolean };

export type TSelectProps = {
  label: string;
  options: readonly TSelectOption[];
  value: string | null;
  onChange: (value: string) => void;
  placeholder?: string;
  hint?: string;
  error?: string;
  disabled?: boolean;
};
