export type TChoiceChipsProps = {
  legend: string;
  options: readonly { value: string; label: string }[];
  selected: readonly string[];
  onChange: (selected: string[]) => void;
  emptyText?: string;
};
