import type { TIllustrationName } from '@fitpack/theme';

export type TFoodIllustrationProps = {
  name: TIllustrationName;
  /** Edge length (default 56). */
  size?: number;
};

export type TFoodGroupPictureProps = {
  /** Built-in picture key (unknown keys fall back to `fallback`). */
  illustration?: string | null;
  /** Uploaded SVG (validated by the API). */
  svgMarkup?: string | null;
  size?: number;
  fallback?: TIllustrationName;
};
