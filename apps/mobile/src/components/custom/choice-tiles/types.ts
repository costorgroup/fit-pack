export type TChoiceTileTone = 'select' | 'exclude' | 'flag';

export type TChoiceTile = {
  value: string;
  label: string;
  /** Picture key… */
  illustration?: string | null;
  /** …or an uploaded SVG. */
  svgMarkup?: string | null;
  caption?: string;
  disabled?: boolean;
};

export type TChoiceTilesProps = {
  legend: string;
  options: readonly TChoiceTile[];
  selected: readonly string[];
  onChange: (selected: string[]) => void;
  multiple?: boolean;
  /** select: green check · exclude: crossed out · flag: allergen warning. */
  tone?: TChoiceTileTone;
  /** Two columns of large tiles instead of three. */
  size?: 'md' | 'lg';
};
