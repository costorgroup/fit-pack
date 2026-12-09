import type { TBrandLogoSize } from './types';

/** Mark edge length, its corner radius and the wordmark size per logo size (px). */
export const LOGO_SIZES: Record<TBrandLogoSize, { mark: number; radius: number; text: number }> = {
  sm: { mark: 28, radius: 9, text: 17 },
  md: { mark: 34, radius: 11, text: 20 },
  lg: { mark: 44, radius: 14, text: 26 },
};
