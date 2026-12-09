/**
 * Minimal WCAG contrast helpers (the theme package is TypeScript-source only and cannot be
 * imported by this Node-built package). Mirrors `pickReadable` in @fitpack/theme.
 */
const channel = (value: number) => {
  const c = value / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};

const luminance = (hex: string) => {
  const n = Number.parseInt(hex.slice(1), 16);
  return (
    0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255)
  );
};

const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
};

/** White or dark ink, whichever reads better on `background` (a `#rrggbb` color). */
export const readableTextOn = (background: string): string =>
  contrast(background, '#FFFFFF') >= contrast(background, '#1C2113') ? '#FFFFFF' : '#1C2113';

const toHex = (n: number) => Math.round(n).toString(16).padStart(2, '0');

/** Mixes `hex` toward black by `weight` (0–1). */
const darken = (hex: string, weight: number) => {
  const n = Number.parseInt(hex.slice(1), 16);
  const ch = (shift: number) => toHex(((n >> shift) & 255) * (1 - weight));
  return `#${ch(16)}${ch(8)}${ch(0)}`.toUpperCase();
};

/**
 * Button colors matching the theme's `white` text preference: the accent is deepened just
 * until white text reaches 4.5:1 (e.g. #8CDF25 → #4D7B14).
 */
export const whiteTextButton = (accent: string): { background: string; color: string } => {
  for (let step = 0; step <= 40; step += 1) {
    const background = step === 0 ? accent.toUpperCase() : darken(accent, step / 40);
    if (contrast(background, '#FFFFFF') >= 4.5) return { background, color: '#FFFFFF' };
  }
  return { background: '#000000', color: '#FFFFFF' };
};
