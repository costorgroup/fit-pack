import { describe, expect, it } from 'vitest';
import {
  base32Decode,
  base32Encode,
  decryptSecret,
  encryptSecret,
  hashRecoveryCode,
  hotp,
  newRecoveryCodes,
  stepAt,
  verifyTotp,
} from './totp.js';

// RFC 6238 Appendix B secret (SHA-1).
const SECRET = Buffer.from('12345678901234567890');

describe('TOTP', () => {
  it('matches the RFC 6238 test vectors (6-digit truncation)', () => {
    expect(hotp(SECRET, stepAt(new Date(59_000)), 8)).toBe('94287082');
    expect(hotp(SECRET, stepAt(new Date(1_111_111_109_000)), 8)).toBe('07081804');
    expect(hotp(SECRET, stepAt(new Date(59_000)))).toBe('287082');
  });

  it('accepts ±1 step and refuses replay of an accepted step', () => {
    const now = new Date(1_111_111_109_000);
    const code = hotp(SECRET, stepAt(now) - 1);
    const step = verifyTotp(SECRET, code, now, null);
    expect(step).toBe(stepAt(now) - 1);
    expect(verifyTotp(SECRET, code, now, step)).toBeNull();
    expect(verifyTotp(SECRET, hotp(SECRET, stepAt(now) + 3), now, null)).toBeNull();
    expect(verifyTotp(SECRET, '12345', now, null)).toBeNull();
  });

  it('round-trips base32 and the encrypted secret', () => {
    expect(base32Encode(Buffer.from('foobar'))).toBe('MZXW6YTBOI');
    expect(base32Decode('MZXW6YTBOI').toString()).toBe('foobar');
    const box = encryptSecret(SECRET, 'k'.repeat(32));
    expect(box).not.toContain(base32Encode(SECRET));
    expect(decryptSecret(box, 'k'.repeat(32))).toEqual(SECRET);
    expect(() => decryptSecret(box, 'x'.repeat(32))).toThrow();
  });

  it('makes distinct, normalisable recovery codes', () => {
    const codes = newRecoveryCodes();
    expect(new Set(codes).size).toBe(8);
    expect(codes[0]).toMatch(/^[2-9A-Z]{4}-[2-9A-Z]{4}$/);
    expect(hashRecoveryCode(codes[0]!.toLowerCase())).toBe(hashRecoveryCode(codes[0]!));
  });
});
