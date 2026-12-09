import { birthFromIso, birthToIso, groupFrom, intentFrom } from './parse';

describe('birth date input', () => {
  it('turns a typed date into ISO and back', () => {
    expect(birthToIso('17.05.1994')).toBe('1994-05-17');
    expect(birthToIso('7.5.1994.')).toBe('1994-05-07');
    expect(birthFromIso('1994-05-17')).toBe('17.05.1994');
  });
  it('stays empty while the date is incomplete', () => {
    expect(birthToIso('17.05.')).toBe('');
    expect(birthFromIso(null)).toBe('');
  });
});

describe('development payment redirects', () => {
  it('reads the intent or the household group id', () => {
    expect(intentFrom('http://localhost:3001/checkout/dev-pay?intent=abc')).toBe('abc');
    expect(groupFrom('http://localhost:3001/checkout/dev-pay?group=g-1&x=1')).toBe('g-1');
    expect(groupFrom('http://localhost:3001/checkout/dev-pay?intent=abc')).toBeNull();
  });
});
