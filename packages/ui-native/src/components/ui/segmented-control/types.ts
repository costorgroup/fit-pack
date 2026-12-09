export type TSegmentedOption<TValue extends string> = { value: TValue; label: string };

export type TSegmentedControlProps<TValue extends string> = {
  legend: string;
  options: readonly TSegmentedOption<TValue>[];
  value: TValue;
  onChange: (value: TValue) => void;
  fullWidth?: boolean;
};
