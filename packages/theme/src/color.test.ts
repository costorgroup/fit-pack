import { describe, expect, it } from 'vitest';
import { contrastRatio, mix, parseHex, pickReadable, toHex } from './color';

describe('color math', () => {
  it('parses and serializes hex colors', () => {
    expect(parseHex('#278A58')).toEqual({ r: 39, g: 138, b: 88 });
    expect(toHex({ r: 39, g: 138, b: 88 })).toBe('#278a58');
  });

  it('rejects malformed hex values', () => {
    expect(() => parseHex('#fff')).toThrow();
    expect(() => parseHex('green')).toThrow();
  });

  it('computes WCAG contrast ratios', () => {
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 5);
    expect(contrastRatio('#FFFFFF', '#FFFFFF')).toBeCloseTo(1, 5);
    expect(contrastRatio('#777777', '#FFFFFF')).toBeCloseTo(4.48, 1);
  });

  it('mixes colors linearly', () => {
    expect(mix('#000000', '#FFFFFF', 0.5)).toBe('#808080');
    expect(mix('#278A58', '#278A58', 0.3)).toBe('#278a58');
  });

  it('picks the most readable foreground', () => {
    expect(pickReadable('#FFFF00', ['#FFFFFF', '#000000'])).toBe('#000000');
    expect(pickReadable('#123456', ['#FFFFFF', '#000000'])).toBe('#FFFFFF');
  });
});
