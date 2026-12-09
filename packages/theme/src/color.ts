import type { THexColor } from './types';

type TRgb = { r: number; g: number; b: number };

const HEX_PATTERN = /^#([0-9a-f]{6})$/i;

export const isHexColor = (value: string): value is THexColor => HEX_PATTERN.test(value);

export const parseHex = (hex: string): TRgb => {
  const match = HEX_PATTERN.exec(hex);
  if (!match?.[1]) throw new Error(`Invalid hex color "${hex}". Expected #rrggbb.`);
  const n = Number.parseInt(match[1], 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
};

const toHexPart = (value: number) =>
  Math.round(Math.min(255, Math.max(0, value)))
    .toString(16)
    .padStart(2, '0');

export const toHex = ({ r, g, b }: TRgb): THexColor =>
  `#${toHexPart(r)}${toHexPart(g)}${toHexPart(b)}`;

/** Linear mix: weight 0 returns `a`, weight 1 returns `b`. */
export const mix = (a: string, b: string, weight: number): THexColor => {
  const ca = parseHex(a);
  const cb = parseHex(b);
  return toHex({
    r: ca.r + (cb.r - ca.r) * weight,
    g: ca.g + (cb.g - ca.g) * weight,
    b: ca.b + (cb.b - ca.b) * weight,
  });
};

const channel = (value: number) => {
  const c = value / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};

/** WCAG 2.x relative luminance. */
export const relativeLuminance = (hex: string): number => {
  const { r, g, b } = parseHex(hex);
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
};

/** WCAG 2.x contrast ratio between two colors (1–21). */
export const contrastRatio = (a: string, b: string): number => {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  const [hi, lo] = la > lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
};

/** Picks whichever of the candidates has the best contrast against `background`. */
export const pickReadable = (background: string, candidates: readonly string[]): string => {
  let best = candidates[0];
  if (!best) throw new Error('pickReadable requires at least one candidate');
  for (const candidate of candidates) {
    if (contrastRatio(candidate, background) > contrastRatio(best, background)) best = candidate;
  }
  return best;
};

/**
 * Moves `color` toward `target` in small steps until it reaches `minRatio` against `background`.
 * Returns the first passing color, or `target` if nothing earlier passes.
 */
export const adjustForContrast = (
  color: string,
  background: string,
  minRatio: number,
  target: THexColor,
): THexColor => {
  for (let step = 0; step <= 20; step += 1) {
    const candidate = mix(color, target, step / 20);
    if (contrastRatio(candidate, background) >= minRatio) return candidate;
  }
  return target;
};

/** Like `adjustForContrast`, but the result must pass against every background. */
export const adjustForContrastAll = (
  color: string,
  backgrounds: readonly string[],
  minRatio: number,
  target: THexColor,
): THexColor => {
  for (let step = 0; step <= 20; step += 1) {
    const candidate = mix(color, target, step / 20);
    if (backgrounds.every((bg) => contrastRatio(candidate, bg) >= minRatio)) return candidate;
  }
  return target;
};
