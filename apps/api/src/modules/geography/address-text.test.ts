import { describe, expect, it } from 'vitest';
import { houseNumber, parseQuery, streetKey, toLatin } from './address-text.js';

describe('address text', () => {
  it('writes Cyrillic names in Latin', () => {
    expect(toLatin('Љубе Џонића, Његошева')).toBe('Ljube Džonića, Njegoševa');
    expect(houseNumber('12 А')).toBe('12a');
  });

  it('finds a street however it is typed', () => {
    const finds = (name: string, typed: string) =>
      parseQuery(typed).words.every((w) => streetKey(name).includes(` ${w}`));
    expect(finds('Саве Ковачевића', 'save kov')).toBe(true);
    expect(finds('Ђорђа Андрејевића Куна', 'Djordja')).toBe(true);
    expect(finds('Ђорђа Андрејевића Куна', 'đorđa kuna')).toBe(true);
    expect(finds('Краља Петра првог', 'Ul. Kralja Petra I')).toBe(true);
    expect(finds('Саве Ковачевића', 'ačevića')).toBe(false);
  });

  it('separates the number from the street', () => {
    expect(parseQuery('Kralja Petra 10 a')).toEqual({ words: ['kralja', 'petra'], number: '10a' });
    expect(parseQuery('Kralja Petra br. 10/3').number).toBe('10');
    expect(parseQuery('27. marta')).toEqual({ words: ['27', 'marta'], number: null });
    expect(parseQuery('27. marta 5')).toEqual({ words: ['27', 'marta'], number: '5' });
    expect(parseQuery('  ')).toEqual({ words: [], number: null });
  });
});
