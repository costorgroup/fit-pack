import { en } from './messages/en';
import { srLatn } from './messages/sr-latn';

export const DEFAULT_LOCALE = 'sr-Latn-RS';
export const SUPPORTED_LOCALES = ['sr-Latn-RS', 'en'] as const;
export type TLocale = (typeof SUPPORTED_LOCALES)[number];

type TMessageTree = { [key: string]: string | TMessageTree };

type TLeafPaths<T> = {
  [K in keyof T & string]: T[K] extends string ? K : `${K}.${TLeafPaths<T[K]>}`;
}[keyof T & string];

export type TMessages = typeof srLatn;
export type TMessageKey = TLeafPaths<TMessages>;

/** English covers what the public website shows; anything missing falls back to Serbian. */
const catalogs: Record<TLocale, TMessageTree> = { 'sr-Latn-RS': srLatn, en };

const lookup = (tree: TMessageTree, key: string): string | undefined => {
  let node: string | TMessageTree | undefined = tree;
  for (const part of key.split('.')) {
    if (typeof node !== 'object') return undefined;
    node = node[part];
  }
  return typeof node === 'string' ? node : undefined;
};

/** Returns a typed translator. `{name}` placeholders are replaced from `params`. */
export const createTranslator = (locale: TLocale = DEFAULT_LOCALE) => {
  const catalog = catalogs[locale];
  return (key: TMessageKey, params?: Record<string, string | number>): string => {
    const template = lookup(catalog, key) ?? lookup(srLatn, key) ?? key;
    if (!params) return template;
    return template.replace(/\{(\w+)\}/g, (match, name: string) =>
      name in params ? String(params[name]) : match,
    );
  };
};

export const t = createTranslator();
export type TTranslator = typeof t;
export { srLatn };
