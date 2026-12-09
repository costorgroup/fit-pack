import { describe, expect, it } from 'vitest';
import { normalizeSerbianPhone } from './serbian-phone.js';

describe('normalizeSerbianPhone', () => {
  it.each([
    ['064 123 4567', '+381641234567'],
    ['064/123-45-67', '+381641234567'],
    ['+381 64 1234567', '+381641234567'],
    ['00381641234567', '+381641234567'],
    ['+381 (0)64 123 4567', '+381641234567'],
    ['034 123 456', '+38134123456'],
  ])('normalizes %s', (input, expected) => {
    expect(normalizeSerbianPhone(input)).toBe(expected);
  });

  it.each(['641234567', '+38564123456', '064 12', 'abc', '+381 64 1234 56789'])(
    'rejects %s',
    (input) => {
      expect(normalizeSerbianPhone(input)).toBeNull();
    },
  );
});
