export type TChoiceChipsProps = {
  /** Accessible group name. */
  legend: string;
  options: readonly { value: string; label: string }[];
  selected: readonly string[];
  onChange: (selected: string[]) => void;
  /** Shown when there are no options. */
  emptyText?: string;
  hideLegend?: boolean;
};
