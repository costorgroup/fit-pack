import { describe, expect, it } from 'vitest';
import { formatRsd, isDecimalString } from './money';

const normalizeSpaces = (s: string) => s.replace(/\s/g, ' ');

describe('formatRsd', () => {
  it('formats decimal strings with Serbian grouping', () => {
    expect(normalizeSpaces(formatRsd('1234567.5'))).toBe('1.234.567,50 RSD');
    expect(normalizeSpaces(formatRsd('1290'))).toBe('1.290 RSD');
    expect(normalizeSpaces(formatRsd('1290.00'))).toBe('1.290 RSD');
    expect(normalizeSpaces(formatRsd('-649.44'))).toBe('-649,44 RSD');
  });

  it('does not lose precision on large values', () => {
    expect(normalizeSpaces(formatRsd('9007199254740993.25'))).toBe('9.007.199.254.740.993,25 RSD');
  });

  it('rejects non-decimal input', () => {
    expect(() => formatRsd('12,50')).toThrow();
    expect(() => formatRsd('NaN')).toThrow();
    expect(isDecimalString('-10.00')).toBe(true);
  });
});
