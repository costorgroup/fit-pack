import { describe, expect, it } from 'vitest';
import { randomNumericCode, randomToken, safeEqualHex, sha256Hex } from './crypto.js';

describe('crypto helpers', () => {
  it('produces url-safe tokens of the requested entropy', () => {
    const token = randomToken(32);
    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(randomToken()).not.toBe(token);
  });

  it('produces 6-digit codes', () => {
    for (let i = 0; i < 200; i += 1) expect(randomNumericCode()).toMatch(/^\d{6}$/);
  });

  it('hashes deterministically and compares in constant time', () => {
    expect(sha256Hex('abc')).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
    expect(safeEqualHex(sha256Hex('a'), sha256Hex('a'))).toBe(true);
    expect(safeEqualHex(sha256Hex('a'), sha256Hex('b'))).toBe(false);
    expect(safeEqualHex('ab', 'abcd')).toBe(false);
  });
});
