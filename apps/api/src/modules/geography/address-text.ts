/** Text side of the address suggestions (ADR 047): the same key for what is stored and typed. */

const LATIN: Record<string, string> = {
  ...Object.fromEntries(
    [...'абвгдђежзијклмнопрстћуфхцчш'].map((c, i) => [c, [...'abvgdđežzijklmnoprstćufhcčš'][i]!]),
  ),
  љ: 'lj',
  њ: 'nj',
  џ: 'dž',
};

/** Map data is mostly in Cyrillic; the apps are in Latin. */
export const toLatin = (text: string): string =>
  [...text]
    .map((char) => {
      const latin = LATIN[char.toLowerCase()];
      if (!latin) return char;
      return char === char.toLowerCase() ? latin : latin[0]!.toUpperCase() + latin.slice(1);
    })
    .join('');

/** Lower case, no diacritics; "đ", "dj" and "d" are typed for the same letter. */
const plain = (text: string) =>
  toLatin(text)
    .toLowerCase()
    .replace(/đ|dj/g, 'd')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

/** Other ways a word of a street name is written. */
const ALSO: Record<string, string> = {
  prvog: 'i',
  drugog: 'ii',
  treceg: 'iii',
  ii: 'drugog',
  iii: 'treceg',
  dr: 'doktora',
  doktora: 'dr',
};
const SKIPPED = new Set(['ulica', 'ul', 'br', 'broj']);

/** Words of a street, each after a space, so " word" finds the start of any of them. */
export const streetKey = (name: string) => {
  const words = plain(name).split(' ');
  return ` ${[...words, ...words.flatMap((w) => ALSO[w] ?? [])].join(' ')}`;
};

/** "12 A" and "12а" are "12a"; a range or a flat after a slash stays as written. */
export const houseNumber = (text: string) =>
  toLatin(text).toLowerCase().replace(/\s+/g, '').slice(0, 20);

/** "Kralja Petra 10 a" → its words and "10a"; a number that starts a name is a part of it. */
export const parseQuery = (query: string) => {
  const words = plain(query)
    .split(' ')
    .filter((w) => w && !SKIPPED.has(w));
  const match = /^(.*?[a-z].*?) (\d+) ?([a-z]?)(?: \d+)?$/.exec(words.join(' '));
  return match
    ? { words: match[1]!.split(' '), number: `${match[2]}${match[3]}` }
    : { words, number: null };
};
