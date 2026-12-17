import { createPalette } from './palette';
import { createStaticTokens, DEFAULT_ACCENT_HEX } from './tokens';
import type { TPalette, TThemeMode, TTheme } from './types';

/**
 * Key of the stored preference in native device storage, and the old web localStorage key
 * (web moved to the `fp-theme` cookie; the init script migrates and removes the old value).
 */
export const THEME_STORAGE_KEY = 'fp-theme-mode';
/**
 * First-party preference cookie on each web origin: `light` | `dark` | `system`. Strictly
 * necessary (a setting the visitor chose themselves), so it works without optional consent.
 * Host-only: the website, the customer app and admin each keep their own (ADR 037).
 */
export const THEME_COOKIE = 'fp-theme';
export const THEME_COOKIE_MAX_AGE_SECONDS = 365 * 24 * 60 * 60;
/** `<html data-theme="light|dark">` is set only for explicit choices; absent means system. */
export const THEME_ATTRIBUTE = 'data-theme';
/** `<html data-theme-preference="light|dark|system">`: the stored preference, always present. */
export const THEME_PREFERENCE_ATTRIBUTE = 'data-theme-preference';
/** BroadcastChannel that tells other tabs of the same origin about a new preference. */
export const THEME_CHANNEL = 'fp-theme';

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
 * Inline, render-blocking script for `<head>`: applies the stored preference before first paint
 * (no flash, no hydration mismatch: React never renders these attributes). Reads the cookie;
 * a value left in the old localStorage key is moved to the cookie once. Keep tiny and
 * dependency-free; it is injected as a string.
 */
export const themeInitScript = `(function(){try{var d=document.documentElement,m=null,c=document.cookie.match(/(?:^|;\\s*)${THEME_COOKIE}=(light|dark|system)(?:;|$)/);if(c){m=c[1]}else{var l=null;try{l=localStorage.getItem('${THEME_STORAGE_KEY}')}catch(e){}if(l==='light'||l==='dark'){m=l;document.cookie='${THEME_COOKIE}='+l+';path=/;max-age=${THEME_COOKIE_MAX_AGE_SECONDS};samesite=lax'+(location.protocol==='https:'?';secure':'');try{localStorage.removeItem('${THEME_STORAGE_KEY}')}catch(e){}}}if(m!=='light'&&m!=='dark')m='system';if(m==='system')d.removeAttribute('${THEME_ATTRIBUTE}');else d.setAttribute('${THEME_ATTRIBUTE}',m);d.setAttribute('${THEME_PREFERENCE_ATTRIBUTE}',m)}catch(e){}})();`;

export const isThemeMode = (value: unknown): value is TThemeMode =>
  value === 'light' || value === 'dark' || value === 'system';
