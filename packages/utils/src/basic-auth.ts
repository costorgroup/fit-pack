/** Equal-length-independent comparison that always looks at every character (no early exit). */
const sameText = (a: string, b: string): boolean => {
  let diff = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i += 1) {
    diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  }
  return diff === 0;
};

const BASE64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

/** Base64 → UTF-8 text without platform APIs (this package targets plain ECMAScript). */
const decodeBase64Utf8 = (value: string): string | null => {
  const clean = value.replace(/=+$/, '');
  if (clean.length % 4 === 1) return null;
  let bits = 0;
  let buffer = 0;
  let encoded = '';
  for (const char of clean) {
    const index = BASE64.indexOf(char);
    if (index < 0) return null;
    buffer = (buffer << 6) | index;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      encoded += `%${((buffer >> bits) & 0xff).toString(16).padStart(2, '0')}`;
    }
  }
  try {
    return decodeURIComponent(encoded);
  } catch {
    return null;
  }
};

/**
 * HTTP Basic password in front of a website while FitPack is not public (ADR 033).
 *
 * `expected` is `user:password` (the `SITE_BASIC_AUTH` variable). Unset or empty turns the check
 * off. A value without a user or a password locks the site instead of opening it, so a typo
 * never exposes it.
 */
export const basicAuthAllows = (
  authorization: string | null | undefined,
  expected: string | null | undefined,
): boolean => {
  if (!expected) return true;
  const colon = expected.indexOf(':');
  if (colon < 1 || colon === expected.length - 1) return false;
  const match = /^Basic\s+(\S+)\s*$/i.exec(authorization ?? '');
  if (!match) return false;
  const given = decodeBase64Utf8(match[1]!);
  return given !== null && sameText(given, expected);
};
