import type { TBrandLogoSize } from './types';

/** Rendered logo height and the gap before the suffix per logo size (px). */
export const LOGO_SIZES: Record<TBrandLogoSize, { height: number; gap: number }> = {
  sm: { height: 32, gap: 10 },
  md: { height: 42, gap: 12 },
  lg: { height: 56, gap: 14 },
};
