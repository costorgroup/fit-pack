import { describe, expect, it } from 'vitest';
import { createNativeTheme } from './native';
import { NATIVE_FONT_FAMILIES, radiusScale } from './tokens';
import { createWebTheme } from './web';

describe('static tokens', () => {
  it('orders radii from small controls to large parent containers', () => {
    const { xs, sm, md, lg, xl } = radiusScale;
    expect([xs, sm, md, lg, xl]).toEqual([...[xs, sm, md, lg, xl]].sort((a, b) => a - b));
  });

  it('gives web text DM Sans body, Poppins display and M PLUS U numeric faces with numeric weights', () => {
    const { fonts, display, numeric } = createWebTheme().typography;
    expect(fonts.bold.fontFamily).toContain('DM Sans');
    expect(fonts.bold.fontWeight).toBe('700');
    expect(display.semibold.fontFamily).toMatch(/^'Poppins'/);
    expect(numeric.medium.fontFamily).toMatch(/^'M PLUS U'/);
  });

  it('gives native text one registered family per weight and no fontWeight', () => {
    const { fonts, fontFamily } = createNativeTheme('light').typography;
    expect(fontFamily).toBe(NATIVE_FONT_FAMILIES.regular);
    for (const [weight, face] of Object.entries(fonts)) {
      expect(face.fontFamily).toBe(NATIVE_FONT_FAMILIES[weight as keyof typeof fonts]);
      expect(face.fontWeight).toBeUndefined();
    }
    const { display, numeric } = createNativeTheme('dark').typography;
    for (const face of [...Object.values(display), ...Object.values(numeric)]) {
      expect(face.fontFamily).toMatch(/^(Poppins|MPLUSU)_/);
      expect(face.fontWeight).toBeUndefined();
    }
  });
});
