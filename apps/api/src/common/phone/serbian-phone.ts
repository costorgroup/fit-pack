/**
 * Normalizes Serbian phone numbers to E.164 (+381…). Accepts common local formats:
 * "064 123 4567", "064/123-45-67", "+381 64 1234567", "00381641234567".
 * Serbian national significant numbers (without the trunk 0) are 8–9 digits.
 * Returns null when the input is not a plausible Serbian number.
 */
export const normalizeSerbianPhone = (input: string): string | null => {
  const compact = input.replace(/[\s\-/().]/g, '');
  let national: string;
  if (compact.startsWith('+381')) national = compact.slice(4);
  else if (compact.startsWith('00381')) national = compact.slice(5);
  else if (compact.startsWith('0')) national = compact.slice(1);
  else return null;
  if (national.startsWith('0')) national = national.slice(1);
  if (!/^[1-9]\d{7,8}$/.test(national)) return null;
  return `+381${national}`;
};
