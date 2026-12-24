export type TCheckboxOption = {
  value: string;
  label: string;
  description?: string;
  disabled?: boolean;
};

export type TCheckboxGroupProps = {
  legend: string;
  options: readonly TCheckboxOption[];
  value: readonly string[];
  onToggle: (value: string, checked: boolean) => void;
  hint?: string;
};
