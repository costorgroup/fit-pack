import { parseMarkdown, type TInline } from '@fitpack/utils';

export type TCmsSection = { title: string; body: TInline[][] };

const plain = (parts: TInline[]) => parts.map((p) => p.value).join('');

/** Every "## 1. Naslov" of the CMS text starts a section; the number is drawn by the page. */
export const toSections = (body: string): TCmsSection[] => {
  const sections: TCmsSection[] = [];
  for (const block of parseMarkdown(body)) {
    if (block.type === 'h2') {
      sections.push({ title: plain(block.inline).replace(/^\d+\.\s*/, ''), body: [] });
    } else {
      sections.at(-1)?.body.push(...(block.type === 'ul' ? block.items : [block.inline]));
    }
  }
  return sections;
};
