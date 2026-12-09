import { describe, expect, it } from 'vitest';
import { parseInline, parseMarkdown } from './markdown';

describe('markdown subset', () => {
  it('parses headings, paragraphs and lists', () => {
    const blocks = parseMarkdown('## Naslov\nPrvi red\ndrugi red\n\n- jedan\n- **dva**\n\n### Pod');
    expect(blocks.map((b) => b.type)).toEqual(['h2', 'p', 'ul', 'h3']);
    expect(blocks[1]).toEqual({
      type: 'p',
      inline: [{ type: 'text', value: 'Prvi red drugi red' }],
    });
    expect(blocks[2]).toMatchObject({
      type: 'ul',
      items: [[{ type: 'text', value: 'jedan' }], [{ type: 'strong', value: 'dva' }]],
    });
  });

  it('keeps only safe links and never emits markup', () => {
    expect(parseInline('vidi [uslove](/terms) i [x](javascript:alert(1))')).toEqual([
      { type: 'text', value: 'vidi ' },
      { type: 'link', value: 'uslove', href: '/terms' },
      { type: 'text', value: ' i ' },
      { type: 'text', value: 'x' },
      { type: 'text', value: ')' },
    ]);
    expect(parseInline('<script>x</script> _ok_')).toEqual([
      { type: 'text', value: '<script>x</script> ' },
      { type: 'em', value: 'ok' },
    ]);
  });
});
