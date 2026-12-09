/**
 * - `select`: a positive choice (green check).
 * - `exclude`: "I don't eat this" (crossed out, red badge).
 * - `flag`: a safety mark such as an allergen (red outline, warning badge).
 */
export type TChoiceTileTone = 'select' | 'exclude' | 'flag';

export type TChoiceTile = {
  value: string;
  label: string;
  /** Built-in picture key… */
  illustration?: string | null;
  /** …or an uploaded SVG (shown as an image). */
  svgMarkup?: string | null;
  /** Small text under the label. */
  caption?: string;
  disabled?: boolean;
};

export type TChoiceTilesProps = {
  legend: string;
  hideLegend?: boolean;
  options: readonly TChoiceTile[];
  selected: readonly string[];
  onChange: (selected: string[]) => void;
  /** `single` behaves like a radio group. */
  multiple?: boolean;
  tone?: TChoiceTileTone;
  /** Larger tiles for 2–4 big choices. */
  size?: 'md' | 'lg';
};
