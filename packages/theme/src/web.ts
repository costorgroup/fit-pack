import { createPalette } from './palette';
import { createStaticTokens, DEFAULT_ACCENT_HEX } from './tokens';
import type { TPalette, TThemeMode, TTheme } from './types';

/** localStorage key holding the user's explicit `light` | `dark` choice (absent = system). */
export const THEME_STORAGE_KEY = 'fp-theme-mode';
/** `<html data-theme="light|dark">` is set only for explicit choices; absent means system. */
export const THEME_ATTRIBUTE = 'data-theme';

const toKebab = (value: string) => value.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);

type TLeaf = { path: string[]; value: string };

const flatten = (node: object, path: string[] = []): TLeaf[] =>
  Object.entries(node).flatMap(([key, value]) =>
    typeof value === 'string' ? [{ path: [...path, key], value }] : flatten(value, [...path, key]),
  );

const cssVarName = (path: string[]) => `--fp-${path.map(toKebab).join('-')}`;

const mapPalette = (node: object, path: string[] = []): object =>
  Object.fromEntries(
    Object.entries(node).map(([key, value]) => [
      key,
      typeof value === 'string'
        ? `var(${cssVarName([...path, key])})`
        : mapPalette(value, [...path, key]),
    ]),
  );

/**
 * Web Emotion theme. Colors are CSS variable references so that server-rendered HTML is
 * correct for light, dark and system modes before any JavaScript runs (no theme flash).
 */
export const createWebTheme = (): TTheme => ({
  ...createStaticTokens(),
  colors: mapPalette(createPalette('light', DEFAULT_ACCENT_HEX)) as TPalette,
});

export const paletteToCssDeclarations = (palette: TPalette): string =>
  flatten(palette)
    .map(({ path, value }) => `${cssVarName(path)}:${value};`)
    .join('');

/** Stylesheet defining the palette variables for every mode for a given brand accent. */
export const createThemeCss = (accentHex: string = DEFAULT_ACCENT_HEX): string => {
  const light = paletteToCssDeclarations(createPalette('light', accentHex));
  const dark = paletteToCssDeclarations(createPalette('dark', accentHex));
  return [
    `:root{color-scheme:light;${light}}`,
    `@media (prefers-color-scheme: dark){:root:not([${THEME_ATTRIBUTE}="light"]){color-scheme:dark;${dark}}}`,
    `:root[${THEME_ATTRIBUTE}="dark"]{color-scheme:dark;${dark}}`,
  ].join('\n');
};

/**
 * Inline, render-blocking script for `<head>`: applies the stored explicit choice before
 * first paint. Keep tiny and dependency-free; it is injected as a string.
 */
export const themeInitScript = `(function(){try{var m=localStorage.getItem('${THEME_STORAGE_KEY}');if(m==='light'||m==='dark'){document.documentElement.setAttribute('${THEME_ATTRIBUTE}',m)}}catch(e){}})();`;

export const isThemeMode = (value: unknown): value is TThemeMode =>
  value === 'light' || value === 'dark' || value === 'system';
