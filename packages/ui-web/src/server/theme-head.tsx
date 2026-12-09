import { createThemeCss, DEFAULT_ACCENT_HEX, isHexColor, themeInitScript } from '@fitpack/theme';

export type TThemeHeadProps = {
  /** Server-supplied brand accent (PublicBrandSetting). Falls back to the default green. */
  accentHex?: string | null;
};

/**
 * Server Component for `<head>`: inlines the palette CSS variables for the current brand
 * accent and the render-blocking script that applies an explicit light/dark choice before
 * first paint. Requires `<html suppressHydrationWarning>` because the script may set
 * `data-theme` before React hydrates.
 */
export const ThemeHead = ({ accentHex }: TThemeHeadProps) => {
  const accent = accentHex && isHexColor(accentHex) ? accentHex : DEFAULT_ACCENT_HEX;
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      <style id="fp-theme-vars" dangerouslySetInnerHTML={{ __html: createThemeCss(accent) }} />
    </>
  );
};
