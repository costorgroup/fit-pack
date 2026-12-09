/** Label codes for package units (Code 39-safe: digits and capitals). */
const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'; // Crockford base32: no I, L, O, U

/** Short, unambiguous label code, e.g. `U7K2M9QX`. */
export const newUnitCode = (random: () => number = Math.random): string =>
  `U${Array.from({ length: 8 }, () => ALPHABET[Math.floor(random() * 32)]).join('')}`;
