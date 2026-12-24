import type {
  TAccentTextPreference,
  TDisplayWeightKey,
  TFontSizeKey,
  TFontWeightKey,
  THexColor,
  TNumericWeightKey,
  TSpacingKey,
  TTheme,
} from './types';

/**
 * Brand palette (2026-12-17 rebrand): deep green (dark variant / logo background), emerald
 * accent and mint (text and logo lines on deep green). The logo is mint lines with an emerald
 * outline; on light surfaces the mint lines turn deep green.
 */
export const BRAND_COLORS = {
  deep: '#004B3B',
  emerald: '#01A07E',
  mint: '#D1F2EB',
} as const satisfies Record<string, THexColor>;

/**
 * The one dark green surface for areas that should stand out. White text is readable on every
 * part of it, in light and dark mode.
 */
export const DEEP_GRADIENT = 'linear-gradient(120deg, #00211a 0%, #00483a 48%, #016a55 100%)';

/** Initial brand accent. The live value comes from server-side `PublicBrandSetting`. */
export const DEFAULT_ACCENT_HEX: THexColor = BRAND_COLORS.emerald;
/** Product decision (2026-11-25): buttons carry white text; the fill deepens as needed. */
export const DEFAULT_ACCENT_TEXT_PREFERENCE: TAccentTextPreference = 'white';
export const DEFAULT_COMPANY_NAME = 'FitPack';

export const spacingScale: Record<TSpacingKey, number> = {
  0: 0,
  1: 4,
  2: 8,
  3: 12,
  4: 16,
  5: 20,
  6: 24,
  8: 32,
  10: 40,
  12: 48,
  16: 64,
};

/** Small controls → large parent containers. Pills use `full`. */
export const radiusScale = { xs: 8, sm: 12, md: 16, lg: 24, xl: 32, full: 999 } as const;

export const fontSizeScale: Record<TFontSizeKey, number> = {
  xs: 12,
  sm: 14,
  md: 16,
  lg: 18,
  xl: 21,
  '2xl': 26,
  '3xl': 32,
  '4xl': 44,
};

/**
 * Fonts are bundled with each app (no runtime font CDN). Web: `@fontsource-variable/dm-sans`,
 * `@fontsource/poppins` (500–700), `@fontsource/m-plus-u` (400–500).
 */
export const WEB_FONT_STACK =
  "'DM Sans Variable', 'DM Sans', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";
export const WEB_DISPLAY_FONT_STACK =
  "'Poppins', 'DM Sans Variable', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";
/** Numbers (kcal, grams, prices). */
export const WEB_NUMERIC_FONT_STACK = "'M PLUS U', 'DM Sans Variable', system-ui, sans-serif";

/** Family names registered by the mobile app with `@expo-google-fonts/*` (one per weight). */
export const NATIVE_FONT_FAMILIES: Record<TFontWeightKey, string> = {
  regular: 'DMSans_400Regular',
  medium: 'DMSans_500Medium',
  semibold: 'DMSans_600SemiBold',
  bold: 'DMSans_700Bold',
  extrabold: 'DMSans_800ExtraBold',
};
export const NATIVE_DISPLAY_FONT_FAMILIES: Record<TDisplayWeightKey, string> = {
  medium: 'Poppins_500Medium',
  semibold: 'Poppins_600SemiBold',
  bold: 'Poppins_700Bold',
};
export const NATIVE_NUMERIC_FONT_FAMILIES: Record<TNumericWeightKey, string> = {
  regular: 'MPLUSU_400Regular',
  medium: 'MPLUSU_500Medium',
};

const fontWeights = {
  regular: '400',
  medium: '500',
  semibold: '600',
  bold: '700',
  extrabold: '800',
} as const;
const displayWeights = { medium: '500', semibold: '600', bold: '700' } as const;
const numericWeights = { regular: '400', medium: '500' } as const;

export const breakpoints = { sm: 640, md: 768, lg: 1024, xl: 1280 } as const;

/** Neutral ramps; accent-independent. Warm cream/olive greys read as fresh food, not clinical. */
export const neutrals = {
  light: {
    background: '#F7F6F1',
    surfacePrimary: '#FFFFFF',
    surfaceSecondary: '#EFEDE6',
    surfaceElevated: '#FFFFFF',
    textPrimary: '#25271E',
    textSecondary: '#4D4F44',
    textMuted: '#62645A',
    borderSubtle: '#E6E3DA',
    borderStrong: '#8A8C80',
    overlay: '#14160F',
  },
  /** Neutral blacks and greys (no olive tint), close to the iOS system dark palette (ADR 022). */
  dark: {
    background: '#000000',
    surfacePrimary: '#121212',
    surfaceSecondary: '#1C1C1E',
    surfaceElevated: '#1E1E20',
    textPrimary: '#F4F4F5',
    textSecondary: '#C7C7CC',
    textMuted: '#9C9CA2',
    borderSubtle: '#2C2C2E',
    borderStrong: '#7C7C82',
    overlay: '#000000',
  },
} as const;

export const statusBase = {
  success: '#1F7A45',
  warning: '#B25E09',
  danger: '#D2372F',
  info: '#2563A8',
  highlight: '#F2711C',
} as const;

const px = (value: number) => `${value}px`;

const mapValues = <K extends string | number, V, R>(record: Record<K, V>, fn: (v: V) => R) =>
  Object.fromEntries(Object.entries(record).map(([k, v]) => [k, fn(v as V)])) as Record<K, R>;

const radius = (key: keyof typeof radiusScale) => px(radiusScale[key]);

/** Everything in the theme except colors (identical for web and native). */
export const createStaticTokens = (): Omit<TTheme, 'colors'> => ({
  spacing: mapValues(spacingScale, px),
  spacingNumber: { ...spacingScale },
  radii: {
    xs: radius('xs'),
    sm: radius('sm'),
    md: radius('md'),
    lg: radius('lg'),
    xl: radius('xl'),
    full: radius('full'),
    xsNumber: radiusScale.xs,
    smNumber: radiusScale.sm,
    mdNumber: radiusScale.md,
    lgNumber: radiusScale.lg,
    xlNumber: radiusScale.xl,
    fullNumber: radiusScale.full,
  },
  typography: {
    fontFamily: WEB_FONT_STACK,
    fontFamilyNumeric: WEB_NUMERIC_FONT_STACK,
    sizes: mapValues(fontSizeScale, px),
    sizesNumber: { ...fontSizeScale },
    lineHeights: { tight: 1.2, normal: 1.55, relaxed: 1.7 },
    weights: { ...fontWeights },
    fontFamilyDisplay: WEB_DISPLAY_FONT_STACK,
    letterSpacing: { tight: '-0.025em', tightNumber: -0.5 },
    fonts: mapValues(fontWeights, (fontWeight) => ({ fontFamily: WEB_FONT_STACK, fontWeight })),
    display: mapValues(displayWeights, (fontWeight) => ({
      fontFamily: WEB_DISPLAY_FONT_STACK,
      fontWeight,
    })),
    numeric: mapValues(numericWeights, (fontWeight) => ({
      fontFamily: WEB_NUMERIC_FONT_STACK,
      fontWeight,
    })),
  },
  // Soft, layered and slightly green-tinted: food UIs float cards instead of outlining them.
  shadows: {
    sm: '0 1px 2px rgba(37, 39, 30, 0.04), 0 2px 10px rgba(37, 39, 30, 0.04)',
    md: '0 2px 6px rgba(37, 39, 30, 0.04), 0 12px 32px rgba(37, 39, 30, 0.08)',
    lg: '0 8px 20px rgba(37, 39, 30, 0.08), 0 24px 56px rgba(37, 39, 30, 0.14)',
  },
  nativeShadows: {
    sm: {
      shadowColor: '#25271E',
      shadowOpacity: 0.06,
      shadowRadius: 8,
      shadowOffset: { width: 0, height: 2 },
      elevation: 1,
    },
    md: {
      shadowColor: '#25271E',
      shadowOpacity: 0.08,
      shadowRadius: 18,
      shadowOffset: { width: 0, height: 8 },
      elevation: 3,
    },
    lg: {
      shadowColor: '#25271E',
      shadowOpacity: 0.14,
      shadowRadius: 28,
      shadowOffset: { width: 0, height: 14 },
      elevation: 8,
    },
  },
  breakpoints: { ...breakpoints },
  media: {
    sm: `@media (min-width: ${breakpoints.sm}px)`,
    md: `@media (min-width: ${breakpoints.md}px)`,
    lg: `@media (min-width: ${breakpoints.lg}px)`,
    xl: `@media (min-width: ${breakpoints.xl}px)`,
  },
  motion: { fast: '150ms', normal: '240ms', easing: 'cubic-bezier(0.2, 0, 0, 1)' },
  minTouchTarget: 44,
  zIndex: { header: 100, overlay: 900, modal: 1000, toast: 1100 },
});
