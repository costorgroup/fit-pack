import { describe, expect, it } from 'vitest';
import { contrastRatio } from './color';
import {
  assessAccent,
  createPalette,
  MIN_ON_SOFT_CONTRAST,
  MIN_TEXT_CONTRAST,
  MIN_UI_CONTRAST,
} from './palette';
import { DEFAULT_ACCENT_HEX } from './tokens';
import type { TResolvedThemeMode } from './types';

const accents = [DEFAULT_ACCENT_HEX, '#FFFF00', '#00FF66', '#111111', '#7A1FA2', '#FFFFFF'];
const modes: TResolvedThemeMode[] = ['light', 'dark'];

describe('createPalette', () => {
  for (const mode of modes) {
    for (const accent of accents) {
      describe(`${mode} / ${accent}`, () => {
        const p = createPalette(mode, accent);
        const surfaces = [p.background, p.surface.primary, p.surface.secondary, p.surface.elevated];

        it('keeps body text readable on every surface', () => {
          for (const s of surfaces) {
            expect(contrastRatio(p.text.primary, s)).toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST);
            expect(contrastRatio(p.text.secondary, s)).toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST);
            expect(contrastRatio(p.text.muted, s)).toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST);
          }
        });

        it('keeps input borders distinguishable from surfaces (WCAG 1.4.11)', () => {
          for (const s of [p.surface.primary, p.surface.elevated]) {
            expect(contrastRatio(p.border.strong, s)).toBeGreaterThanOrEqual(MIN_UI_CONTRAST);
          }
        });

        it('keeps text-less accent indicators distinguishable from surfaces', () => {
          for (const s of surfaces) {
            expect(contrastRatio(p.accent.strong, s)).toBeGreaterThanOrEqual(MIN_UI_CONTRAST);
          }
        });

        it('keeps text readable on the hover fill', () => {
          expect(contrastRatio(p.accent.onSolid, p.accent.hover)).toBeGreaterThanOrEqual(
            MIN_TEXT_CONTRAST,
          );
        });

        it('keeps text on the accent readable', () => {
          expect(contrastRatio(p.accent.onSolid, p.accent.solid)).toBeGreaterThanOrEqual(
            MIN_TEXT_CONTRAST,
          );
          for (const s of [...surfaces, p.accent.soft]) {
            expect(contrastRatio(p.accent.text, s)).toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST);
          }
          expect(contrastRatio(p.accent.onSoft, p.accent.soft)).toBeGreaterThanOrEqual(
            MIN_ON_SOFT_CONTRAST,
          );
        });

        it('keeps status colors readable', () => {
          for (const status of [p.success, p.warning, p.danger, p.info, p.highlight]) {
            expect(contrastRatio(status.onSolid, status.solid)).toBeGreaterThanOrEqual(
              MIN_TEXT_CONTRAST,
            );
            expect(contrastRatio(status.text, status.soft)).toBeGreaterThanOrEqual(
              MIN_TEXT_CONTRAST,
            );
          }
        });
      });
    }
  }

  it('uses neutral blacks in dark mode, without a tint (ADR 022)', () => {
    const p = createPalette('dark', DEFAULT_ACCENT_HEX);
    expect(p.background).toBe('#000000');
    expect(p.surface.primary).toBe('#121212');
  });

  it('rejects invalid accents', () => {
    expect(() => createPalette('light', 'green')).toThrow();
  });
});

describe('assessAccent', () => {
  it('darkens the spec example green slightly so white text reaches 4.5:1', () => {
    // #278A58 with white text is 4.44:1 — just below WCAG AA for normal text.
    const { light } = assessAccent('#278A58').modes;
    expect(light.wasAdjusted).toBe(true);
    expect(light.onSolid).toBe('#FFFFFF');
    expect(light.onSolidContrast).toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST);
  });

  it('leaves an already accessible green unchanged', () => {
    expect(assessAccent('#1F6F47').modes.light.wasAdjusted).toBe(false);
  });

  it('deepens the default emerald just enough for white button text, keeping the exact brand', () => {
    const { light } = assessAccent(DEFAULT_ACCENT_HEX).modes;
    expect(light.wasAdjusted).toBe(true);
    expect(light.onSolid).toBe('#FFFFFF');
    expect(light.onSolidContrast).toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST);
    expect(light.onSolidContrast).toBeLessThan(5.6);
    expect(createPalette('light', DEFAULT_ACCENT_HEX).accent.brand).toBe('#01A07E');
  });

  it('auto preference keeps the emerald exact with dark ink text', () => {
    const { light } = assessAccent(DEFAULT_ACCENT_HEX, 'auto').modes;
    expect(light.wasAdjusted).toBe(false);
    expect(light.onSolid).toBe('#1C2113');
  });

  it('auto: keeps a bright yellow exact by giving it dark text', () => {
    const { light } = assessAccent('#FFFF00', 'auto').modes;
    expect(light.wasAdjusted).toBe(false);
    expect(light.onSolid).toBe('#1C2113');
  });

  it('auto: nudges a mid-tone that neither white nor dark text can read on', () => {
    // #808080: 3.95:1 with white, 4.17:1 with ink.
    const { light } = assessAccent('#808080', 'auto').modes;
    expect(light.wasAdjusted).toBe(true);
    expect(light.onSolidContrast).toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST);
  });
});
