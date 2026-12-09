import { describe, expect, it } from 'vitest';
import { code39Bars } from './code39';

describe('Code 39', () => {
  it('encodes start/stop and characters as 5 bars each', () => {
    const { bars, width } = code39Bars('A1');
    expect(bars).toHaveLength(4 * 5);
    // "*" starts with a narrow bar, then a wide space: the second bar starts at 1 + 3.
    expect(bars[0]).toEqual({ x: 0, width: 1 });
    expect(bars[1]!.x).toBe(4);
    expect(width).toBeGreaterThan(0);
  });

  it('refuses characters Code 39 cannot carry', () => {
    expect(() => code39Bars('a$')).toThrow();
    expect(() => code39Bars('U7K2M9QX')).not.toThrow();
  });
});
