import { describe, expect, it } from 'vitest';
import { registerSchema, setPasswordSchema, verifyCodeSchema } from './forms';

describe('form schemas', () => {
  it('requires terms acceptance and a 10+ character password', () => {
    const result = registerSchema.safeParse({
      email: 'a@b.rs',
      password: 'short',
      acceptTerms: false,
    });
    expect(result.success).toBe(false);
    const paths = result.error!.issues.map((i) => i.path[0]);
    expect(paths).toEqual(expect.arrayContaining(['password', 'acceptTerms']));
  });

  it('checks password confirmation', () => {
    expect(
      setPasswordSchema.safeParse({ password: 'long-enough-1', confirm: 'different-1' }).success,
    ).toBe(false);
    expect(
      setPasswordSchema.safeParse({ password: 'long-enough-1', confirm: 'long-enough-1' }).success,
    ).toBe(true);
  });

  it('accepts only 6-digit codes', () => {
    expect(verifyCodeSchema.safeParse({ email: 'a@b.rs', code: '12345' }).success).toBe(false);
    expect(verifyCodeSchema.safeParse({ email: 'a@b.rs', code: '123456' }).success).toBe(true);
  });
});
