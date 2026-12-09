/**
 * Display helpers only. Money arithmetic happens on the server with decimal types;
 * clients receive amounts as decimal strings (e.g. "1290.00") and must not convert
 * them to floating-point numbers for calculation.
 */

const DECIMAL_PATTERN = /^-?\d+(\.\d+)?$/;

export const isDecimalString = (value: string): boolean => DECIMAL_PATTERN.test(value);

const wholeFormatter = new Intl.NumberFormat('sr-Latn-RS', {
  style: 'currency',
  currency: 'RSD',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});
const paraFormatter = new Intl.NumberFormat('sr-Latn-RS', {
  style: 'currency',
  currency: 'RSD',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const WHOLE = /^-?\d+(\.0+)?$/;

/**
 * Formats a decimal string as RSD: whole amounts without decimals, others with two. Uses Intl's exact-decimal string input, so no float
 * conversion happens.
 */
export const formatRsd = (amount: string): string => {
  if (!isDecimalString(amount)) throw new Error(`Invalid decimal amount "${amount}".`);
  // Intl.NumberFormat accepts decimal strings exactly (ECMA-402 NumberFormat v3).
  // Whole dinars without decimals ("1.290 RSD"); otherwise always both para digits ("1.456,50").
  const formatter = WHOLE.test(amount) ? wholeFormatter : paraFormatter;
  return formatter.format(amount as unknown as number);
};
