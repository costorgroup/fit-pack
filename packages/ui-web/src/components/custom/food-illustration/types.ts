import type { TIllustrationName } from './illustrations';

export type { TIllustrationName };

export type TFoodIllustrationProps = {
  name: TIllustrationName;
  /** Edge length in px (default 56). */
  size?: number;
  className?: string;
};

export type TFoodGroupPictureProps = {
  /** Built-in picture key (unknown keys fall back to `fallback`). */
  illustration?: string | null;
  /** Uploaded SVG (validated by the API); shown as an image, never as markup. */
  svgMarkup?: string | null;
  size?: number;
  fallback?: TIllustrationName;
  className?: string;
};
