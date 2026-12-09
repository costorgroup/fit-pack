import { describe, expect, it } from 'vitest';
import { checkSvg } from './svg.js';

const ok =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><circle cx="32" cy="32" r="20" fill="#E2483D"/></svg>';

describe('checkSvg', () => {
  it('accepts a plain picture and drops the XML prolog', () => {
    const result = checkSvg(`<?xml version="1.0"?>\n${ok}`);
    expect(result).toEqual({ ok: true, svg: ok });
  });

  it('keeps internal references (gradients, <use href="#…">)', () => {
    const svg =
      '<svg viewBox="0 0 10 10"><defs><linearGradient id="g"/></defs><rect fill="url(#g)" width="10" height="10"/><use href="#g"/></svg>';
    expect(checkSvg(svg).ok).toBe(true);
  });

  it.each([
    ['script', '<svg viewBox="0 0 1 1"><script>alert(1)</script></svg>'],
    ['handler', '<svg viewBox="0 0 1 1" onload="alert(1)"></svg>'],
    ['external link', '<svg viewBox="0 0 1 1"><use href="https://x.test/a.svg#a"/></svg>'],
    ['xlink', '<svg viewBox="0 0 1 1"><use xlink:href="data:image/png;base64,AA"/></svg>'],
    ['foreignObject', '<svg viewBox="0 0 1 1"><foreignObject/></svg>'],
    ['entity', '<!DOCTYPE svg [<!ENTITY x "y">]><svg viewBox="0 0 1 1"></svg>'],
    ['external css', '<svg viewBox="0 0 1 1"><rect style="fill:url(https://x.test)"/></svg>'],
    ['image', '<svg viewBox="0 0 1 1"><image href="#a"/></svg>'],
    ['not svg', '<html><svg viewBox="0 0 1 1"></svg></html>'],
    ['no viewBox', '<svg width="10" height="10"></svg>'],
  ])('refuses %s', (_, svg) => {
    expect(checkSvg(svg).ok).toBe(false);
  });

  it('refuses oversized files', () => {
    expect(checkSvg(`<svg viewBox="0 0 1 1">${' '.repeat(60_000)}</svg>`).ok).toBe(false);
  });
});
