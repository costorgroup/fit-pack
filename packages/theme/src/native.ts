import { createPalette } from './palette';
import {
  createStaticTokens,
  DEFAULT_ACCENT_HEX,
  NATIVE_DISPLAY_FONT_FAMILIES,
  NATIVE_FONT_FAMILIES,
  NATIVE_NUMERIC_FONT_FAMILIES,
} from './tokens';
import type { TResolvedThemeMode, TTheme } from './types';

/** Native Emotion theme with concrete colors for the resolved mode. */
export const createNativeTheme = (
  mode: TResolvedThemeMode,
  accentHex: string = DEFAULT_ACCENT_HEX,
): TTheme => {
  const tokens = createStaticTokens();
  return {
    ...tokens,
    // React Native has no CSS font stacks: one registered family per weight (see tokens).
    typography: {
      ...tokens.typography,
      fontFamily: NATIVE_FONT_FAMILIES.regular,
      fontFamilyNumeric: NATIVE_NUMERIC_FONT_FAMILIES.regular,
      fontFamilyDisplay: NATIVE_DISPLAY_FONT_FAMILIES.semibold,
      fonts: {
        regular: { fontFamily: NATIVE_FONT_FAMILIES.regular },
        medium: { fontFamily: NATIVE_FONT_FAMILIES.medium },
        semibold: { fontFamily: NATIVE_FONT_FAMILIES.semibold },
        bold: { fontFamily: NATIVE_FONT_FAMILIES.bold },
        extrabold: { fontFamily: NATIVE_FONT_FAMILIES.extrabold },
      },
      display: {
        medium: { fontFamily: NATIVE_DISPLAY_FONT_FAMILIES.medium },
        semibold: { fontFamily: NATIVE_DISPLAY_FONT_FAMILIES.semibold },
        bold: { fontFamily: NATIVE_DISPLAY_FONT_FAMILIES.bold },
      },
      numeric: {
        regular: { fontFamily: NATIVE_NUMERIC_FONT_FAMILIES.regular },
        medium: { fontFamily: NATIVE_NUMERIC_FONT_FAMILIES.medium },
      },
    },
    colors: createPalette(mode, accentHex),
  };
};
