import { createPalette, DEFAULT_ACCENT_HEX, parseHex } from '@fitpack/theme';
import { test as base, expect, type Page } from '@playwright/test';

export const URLS = {
  /** apps/web — marketing website (fitpack.rs). */
  website: 'http://localhost:3000',
  /** apps/app — customer app (app.fitpack.rs). */
  app: 'http://localhost:3001',
  admin: 'http://localhost:3002',
} as const;

/** Fails any test whose page logs a console error (hydration mismatches, runtime errors). */
export const test = base.extend<{ consoleErrors: string[] }>({
  consoleErrors: [
    async ({ page }, use) => {
      const errors: string[] = [];
      page.on('console', (message) => {
        if (message.type() === 'error') errors.push(message.text());
      });
      page.on('pageerror', (error) => errors.push(error.message));
      await use(errors);
      // Requests to an API that is down are expected in some environments.
      const relevant = errors.filter(
        (text) => !/Failed to load resource|ERR_CONNECTION_REFUSED|Failed to fetch/.test(text),
      );
      expect(relevant, 'console errors').toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };

/** Computed background color of <body>. */
export const bodyBackground = (page: Page) =>
  page.evaluate(() => getComputedStyle(document.body).backgroundColor);

/** Theme hex → the `rgb(r, g, b)` string browsers report from getComputedStyle. */
export const toRgb = (hex: string) => {
  const { r, g, b } = parseHex(hex);
  return `rgb(${r}, ${g}, ${b})`;
};

// Derived from the theme so a palette refresh doesn't need test edits.
export const LIGHT_BG = toRgb(createPalette('light', DEFAULT_ACCENT_HEX).background);
export const DARK_BG = toRgb(createPalette('dark', DEFAULT_ACCENT_HEX).background);
/** The seeded brand accent equals the default (migration 20261125110000). */
export const LIGHT_ACCENT = createPalette('light', DEFAULT_ACCENT_HEX).accent;
