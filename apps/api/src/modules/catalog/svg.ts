/** Largest accepted uploaded picture (characters of SVG markup). */
export const SVG_MAX_LENGTH = 50_000;

/**
 * Accepts only plain, self-contained SVG pictures. Anything that can run code or load
 * something from elsewhere is refused (not silently stripped), so what staff upload is
 * exactly what customers see. Clients still render it as an image, never as HTML.
 */
const FORBIDDEN: { pattern: RegExp; reason: string }[] = [
  { pattern: /<script\b/i, reason: 'skripte' },
  { pattern: /<!DOCTYPE|<!ENTITY/i, reason: 'DOCTYPE/ENTITY deklaracije' },
  { pattern: /<foreignObject\b/i, reason: 'foreignObject' },
  {
    pattern: /<(iframe|embed|object|audio|video|image|a|animate|set)\b/i,
    reason: 'ugrađeni elementi ili linkovi',
  },
  { pattern: /\son[a-z]+\s*=/i, reason: 'rukovaoci događajima (on…)' },
  { pattern: /javascript:/i, reason: 'javascript: adrese' },
  { pattern: /(?:xlink:)?href\s*=\s*["'](?!#)/i, reason: 'spoljne reference' },
  { pattern: /url\(\s*["']?(?!#)/i, reason: 'spoljne url() reference' },
  { pattern: /@import/i, reason: '@import' },
];

export type TSvgCheck = { ok: true; svg: string } | { ok: false; reason: string };

export const checkSvg = (input: string): TSvgCheck => {
  const svg = input.replace(/^\uFEFF/, '').trim();
  if (svg.length === 0) return { ok: false, reason: 'Fajl je prazan.' };
  if (svg.length > SVG_MAX_LENGTH) return { ok: false, reason: 'SVG je prevelik (najviše 50 KB).' };
  const body = svg.replace(/^<\?xml[^>]*\?>\s*/i, '').replace(/^(<!--[\s\S]*?-->\s*)+/, '');
  if (!/^<svg[\s>]/i.test(body) || !/<\/svg>$/i.test(body))
    return { ok: false, reason: 'Fajl mora biti jedan <svg> element.' };
  for (const rule of FORBIDDEN) {
    if (rule.pattern.test(body))
      return { ok: false, reason: `SVG ne sme da sadrži ${rule.reason}.` };
  }
  if (!/\bviewBox\s*=/i.test(body))
    return { ok: false, reason: 'SVG mora imati viewBox da bi se pravilno skalirao.' };
  return { ok: true, svg: body };
};
