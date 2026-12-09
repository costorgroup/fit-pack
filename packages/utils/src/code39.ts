/**
 * Code 39 barcode (ISO/IEC 16388) for package labels: scanners read it without extra
 * libraries. Each character is 9 elements (bar, space, …), `1` = wide. Start/stop is `*`.
 */
const PATTERNS: Record<string, string> = {
  '0': '000110100',
  '1': '100100001',
  '2': '001100001',
  '3': '101100000',
  '4': '000110001',
  '5': '100110000',
  '6': '001110000',
  '7': '000100101',
  '8': '100100100',
  '9': '001100100',
  A: '100001001',
  B: '001001001',
  C: '101001000',
  D: '000011001',
  E: '100011000',
  F: '001011000',
  G: '000001101',
  H: '100001100',
  I: '001001100',
  J: '000011100',
  K: '100000011',
  L: '001000011',
  M: '101000010',
  N: '000010011',
  O: '100010010',
  P: '001010010',
  Q: '000000111',
  R: '100000110',
  S: '001000110',
  T: '000010110',
  U: '110000001',
  V: '011000001',
  W: '111000000',
  X: '010010001',
  Y: '110010000',
  Z: '011010000',
  '-': '010000101',
  '.': '110000100',
  ' ': '011000100',
  '*': '010010100',
};

export type TBar = { x: number; width: number };

/** Bars (x, width in narrow-module units) for `text`; wide = 3 narrow; gap of 1 between chars. */
export const code39Bars = (text: string): { bars: TBar[]; width: number } => {
  const value = `*${text.toUpperCase()}*`;
  const bars: TBar[] = [];
  let x = 0;
  for (const char of value) {
    const pattern = PATTERNS[char];
    if (!pattern) throw new Error(`Code 39 cannot encode "${char}"`);
    for (let i = 0; i < 9; i += 1) {
      const width = pattern[i] === '1' ? 3 : 1;
      if (i % 2 === 0) bars.push({ x, width });
      x += width;
    }
    x += 1; // inter-character gap
  }
  return { bars, width: x - 1 };
};
