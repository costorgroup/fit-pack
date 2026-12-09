import { describe, expect, it } from 'vitest';
import { createPalette } from './palette';
import { createThemeCss, createWebTheme, paletteToCssDeclarations } from './web';

describe('web theme', () => {
  it('references a CSS variable for every palette color', () => {
    const theme = createWebTheme();
    expect(theme.colors.accent.solid).toBe('var(--fp-accent-solid)');
    expect(theme.colors.surface.primary).toBe('var(--fp-surface-primary)');
    expect(theme.colors.text.primary).toBe('var(--fp-text-primary)');
  });

  it('declares every variable the theme references', () => {
    const declarations = paletteToCssDeclarations(createPalette('light', '#278A58'));
    const json = JSON.stringify(createWebTheme().colors);
    const referenced = [...json.matchAll(/var\((--fp-[a-z-]+)\)/g)].map((m) => m[1]);
    expect(referenced.length).toBeGreaterThan(20);
    for (const name of referenced) expect(declarations).toContain(`${name}:`);
  });

  it('emits light, system-dark and explicit-dark rules', () => {
    const css = createThemeCss('#278A58');
    expect(css).toContain(':root{color-scheme:light;');
    expect(css).toContain('@media (prefers-color-scheme: dark){:root:not([data-theme="light"])');
    expect(css).toContain(':root[data-theme="dark"]{color-scheme:dark;');
  });
});
