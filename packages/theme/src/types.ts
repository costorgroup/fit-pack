export type TThemeMode = 'light' | 'dark' | 'system';
/** `white`: deepen the fill until white text reads (default). `auto`: keep the fill, pick white or ink. */
export type TAccentTextPreference = 'white' | 'auto';
export type TResolvedThemeMode = 'light' | 'dark';
export type THexColor = `#${string}`;

/** Company-wide brand settings controlled by brand administrators (not per user). */
export type TBrandSettings = {
  accentHex: THexColor;
  companyName: string;
  logoLightUrl?: string | null;
  logoDarkUrl?: string | null;
};

export type TStatusColors = {
  solid: string;
  onSolid: string;
  soft: string;
  text: string;
};

/** Concrete colors for one resolved mode. Every value is a `#rrggbb` hex string. */
export type TPalette = {
  background: string;
  surface: { primary: string; secondary: string; elevated: string };
  text: { primary: string; secondary: string; muted: string; inverse: string };
  border: { subtle: string; strong: string };
  accent: {
    /** The exact brand color set by brand admins: logo, glows, tints, illustrations (no text on it). */
    brand: string;
    /** Brand fill for buttons/chips; always carries `onSolid` text at ≥ 4.5:1. */
    solid: string;
    onSolid: string;
    /** ≥ 3:1 against every surface: for indicators with no text (switch track, progress). */
    strong: string;
    hover: string;
    soft: string;
    onSoft: string;
    text: string;
    focusRing: string;
  };
  success: TStatusColors;
  warning: TStatusColors;
  danger: TStatusColors;
  info: TStatusColors;
  /** Warm food accent for promotions, ratings and "new" labels. Never conveys status alone. */
  highlight: TStatusColors;
  overlay: string;
  /** Logo colors: `ink` lines (mint in dark mode, deep green on light surfaces), emerald `outline`. */
  logo: { ink: string; outline: string };
};

export type TSpacingKey = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 8 | 10 | 12 | 16;
export type TRadiusKey = 'xs' | 'sm' | 'md' | 'lg' | 'xl' | 'full';
export type TFontWeightKey = 'regular' | 'medium' | 'semibold' | 'bold' | 'extrabold';
export type TDisplayWeightKey = 'medium' | 'semibold' | 'bold';
export type TNumericWeightKey = 'regular' | 'medium';

/**
 * A complete font face for one weight. Web uses one variable font and sets `fontWeight`;
 * React Native needs a separately registered family per weight (Android cannot
 * synthesize weights for custom fonts), so native faces carry only `fontFamily`.
 */
export type TFontFace = {
  fontFamily: string;
  fontWeight?: '400' | '500' | '600' | '700' | '800';
};
export type TFontSizeKey = 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '3xl' | '4xl';

/**
 * The Emotion theme shape shared by web (`@emotion/react`) and native (`@emotion/native`).
 * Web themes carry CSS variable references in `colors`; native themes carry hex values.
 * `*Number` scales exist for React Native, which needs unitless numbers.
 */
export type TTheme = {
  colors: TPalette;
  spacing: Record<TSpacingKey, string>;
  spacingNumber: Record<TSpacingKey, number>;
  /** Containers get larger radii than their children: inner = outer − padding. */
  radii: Record<TRadiusKey, string> & {
    xsNumber: number;
    smNumber: number;
    mdNumber: number;
    lgNumber: number;
    xlNumber: number;
    fullNumber: number;
  };
  typography: {
    fontFamily: string;
    fontFamilyNumeric: string;
    sizes: Record<TFontSizeKey, string>;
    sizesNumber: Record<TFontSizeKey, number>;
    lineHeights: { tight: number; normal: number; relaxed: number };
    weights: { regular: '400'; medium: '500'; semibold: '600'; bold: '700'; extrabold: '800' };
    /** Poppins: headings, buttons, brand. */
    fontFamilyDisplay: string;
    /** Headings are set slightly tighter than body text. */
    letterSpacing: { tight: string; tightNumber: number };
    /** Body (DM Sans) faces; spread into native text styles (`...theme.typography.fonts.bold`). */
    fonts: Record<TFontWeightKey, TFontFace>;
    /** Display (Poppins) faces for headings, buttons and labels. */
    display: Record<TDisplayWeightKey, TFontFace>;
    /** Numeric (M PLUS U) faces for nutrition values, prices and counters. */
    numeric: Record<TNumericWeightKey, TFontFace>;
  };
  shadows: { sm: string; md: string; lg: string };
  /** React Native equivalents of `shadows` (iOS shadow props + Android elevation). */
  nativeShadows: Record<'sm' | 'md' | 'lg', TNativeShadow>;
  breakpoints: { sm: number; md: number; lg: number; xl: number };
  media: { sm: string; md: string; lg: string; xl: string };
  motion: { fast: string; normal: string; easing: string };
  minTouchTarget: number;
  zIndex: { header: number; overlay: number; modal: number; toast: number };
};

export type TNativeShadow = {
  shadowColor: string;
  shadowOpacity: number;
  shadowRadius: number;
  shadowOffset: { width: number; height: number };
  elevation: number;
};
