import {
  adjustForContrast,
  adjustForContrastAll,
  contrastRatio,
  isHexColor,
  mix,
  pickReadable,
} from './color';
import { BRAND_COLORS, DEFAULT_ACCENT_TEXT_PREFERENCE, neutrals, statusBase } from './tokens';
import type {
  TAccentTextPreference,
  TPalette,
  TResolvedThemeMode,
  TStatusColors,
  THexColor,
} from './types';

/** WCAG 2.2: 4.5:1 for normal text, 3:1 for UI components and large text. */
export const MIN_TEXT_CONTRAST = 4.5;
/** Accent text on the accent's own soft tint (WCAG AAA with a margin). */
export const MIN_ON_SOFT_CONTRAST = 8;
export const MIN_UI_CONTRAST = 3;

const BLACK: THexColor = '#000000';
const WHITE: THexColor = '#FFFFFF';
/** Warm olive ink: dark text on bright fills (e.g. a bright yellow-green brand). */
const INK: THexColor = '#1C2113';

type TNeutralSet = (typeof neutrals)[TResolvedThemeMode];

const createStatus = (
  base: string,
  mode: TResolvedThemeMode,
  surfaces: readonly string[],
  n: TNeutralSet,
): TStatusColors => {
  const towardContrast = mode === 'light' ? BLACK : WHITE;
  const solid = adjustForContrast(base, WHITE, MIN_TEXT_CONTRAST, BLACK);
  const soft = mix(n.surfacePrimary, base, mode === 'light' ? 0.12 : 0.24);
  return {
    solid,
    onSolid: pickReadable(solid, [WHITE, INK]),
    soft,
    text: adjustForContrastAll(base, [...surfaces, soft], MIN_TEXT_CONTRAST, towardContrast),
  };
};

/**
 * Button fill + text for the brand accent. With the `white` preference the fill is deepened
 * toward black just until white text reaches 4.5:1 (e.g. #01A07E → #008468); `auto` keeps
 * the exact brand color whenever white or ink text reads on it. Text labels identify buttons,
 * so the fill itself need not reach 3:1 against the page; text-less indicators use `strong`.
 */
const resolveAccentSolid = (
  accentHex: string,
  preference: TAccentTextPreference,
): { solid: string; onSolid: string } => {
  if (preference === 'white') {
    for (let step = 0; step <= 40; step += 1) {
      const solid = step === 0 ? accentHex : mix(accentHex, BLACK, step / 40);
      if (contrastRatio(solid, WHITE) >= MIN_TEXT_CONTRAST) return { solid, onSolid: WHITE };
    }
    return { solid: BLACK, onSolid: WHITE };
  }
  const best = pickReadable(accentHex, [WHITE, INK]);
  if (contrastRatio(best, accentHex) >= MIN_TEXT_CONTRAST)
    return { solid: accentHex, onSolid: best };
  const toward = best === WHITE ? BLACK : WHITE;
  for (let step = 1; step <= 20; step += 1) {
    const solid = mix(accentHex, toward, step / 20);
    const onSolid = pickReadable(solid, [WHITE, INK]);
    if (contrastRatio(solid, onSolid) >= MIN_TEXT_CONTRAST) return { solid, onSolid };
  }
  return { solid: toward, onSolid: pickReadable(toward, [WHITE, INK]) };
};

/** Pressed/hover fill: slightly deeper, but never below 4.5:1 with its text. */
const resolveHover = (solid: string, onSolid: string): string => {
  const deeper = mix(solid, onSolid === WHITE ? BLACK : INK, 0.1);
  return contrastRatio(deeper, onSolid) >= MIN_TEXT_CONTRAST ? deeper : mix(solid, WHITE, 0.12);
};

/**
 * Builds a concrete palette for one mode from the company brand accent.
 * Inaccessible accents are adjusted automatically rather than rejected, so an
 * administrator can never publish a brand color that makes text unreadable.
 */
export const createPalette = (
  mode: TResolvedThemeMode,
  accentHex: string,
  preference: TAccentTextPreference = DEFAULT_ACCENT_TEXT_PREFERENCE,
): TPalette => {
  if (!isHexColor(accentHex)) throw new Error(`Invalid accent color "${accentHex}".`);
  const n = neutrals[mode];
  const surfaces = [n.background, n.surfacePrimary, n.surfaceSecondary, n.surfaceElevated];
  const towardContrast = mode === 'light' ? BLACK : WHITE;

  const { solid, onSolid } = resolveAccentSolid(accentHex, preference);
  const strong = adjustForContrastAll(accentHex, surfaces, MIN_UI_CONTRAST, towardContrast);
  const soft = mix(n.surfacePrimary, accentHex, mode === 'light' ? 0.2 : 0.18);
  const text = adjustForContrastAll(
    accentHex,
    [...surfaces, soft],
    MIN_TEXT_CONTRAST,
    towardContrast,
  );
  // Text on the tint of the same hue needs more than the 4.5:1 minimum to look distinct.
  const onSoft = adjustForContrastAll(accentHex, [soft], MIN_ON_SOFT_CONTRAST, towardContrast);

  return {
    background: n.background,
    surface: {
      primary: n.surfacePrimary,
      secondary: n.surfaceSecondary,
      elevated: n.surfaceElevated,
    },
    text: {
      primary: n.textPrimary,
      secondary: n.textSecondary,
      muted: n.textMuted,
      inverse: mode === 'light' ? neutrals.dark.textPrimary : neutrals.light.textPrimary,
    },
    border: { subtle: n.borderSubtle, strong: n.borderStrong },
    accent: {
      brand: accentHex.toUpperCase(),
      solid,
      onSolid,
      strong,
      hover: resolveHover(solid, onSolid),
      soft,
      onSoft,
      text,
      focusRing: text,
    },
    success: createStatus(statusBase.success, mode, surfaces, n),
    warning: createStatus(statusBase.warning, mode, surfaces, n),
    danger: createStatus(statusBase.danger, mode, surfaces, n),
    info: createStatus(statusBase.info, mode, surfaces, n),
    highlight: createStatus(statusBase.highlight, mode, surfaces, n),
    overlay: n.overlay,
    logo: {
      ink: mode === 'light' ? BRAND_COLORS.deep : BRAND_COLORS.mint,
      outline: BRAND_COLORS.emerald,
    },
  };
};

export type TAccentAssessment = {
  accentHex: THexColor;
  modes: Record<
    TResolvedThemeMode,
    { solid: string; onSolid: string; wasAdjusted: boolean; onSolidContrast: number }
  >;
};

/** Explains how a candidate brand accent will render; used by brand settings screens. */
export const assessAccent = (
  accentHex: string,
  preference: TAccentTextPreference = DEFAULT_ACCENT_TEXT_PREFERENCE,
): TAccentAssessment => {
  if (!isHexColor(accentHex)) throw new Error(`Invalid accent color "${accentHex}".`);
  const describe = (mode: TResolvedThemeMode) => {
    const { accent } = createPalette(mode, accentHex, preference);
    return {
      solid: accent.solid,
      onSolid: accent.onSolid,
      wasAdjusted: accent.solid.toLowerCase() !== accentHex.toLowerCase(),
      onSolidContrast: contrastRatio(accent.solid, accent.onSolid),
    };
  };
  return { accentHex, modes: { light: describe('light'), dark: describe('dark') } };
};
