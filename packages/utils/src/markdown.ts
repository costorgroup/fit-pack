/**
 * A deliberately small Markdown subset for CMS text (spec §16): headings (## / ###),
 * paragraphs, bullet lists (- ), **bold**, _italic_ and [links](https://… or /path).
 * It produces tokens — never HTML — so content cannot inject markup or scripts.
 */
export type TInline =
  | { type: 'text'; value: string }
  | { type: 'strong'; value: string }
  | { type: 'em'; value: string }
  | { type: 'link'; value: string; href: string };

export type TBlock =
  | { type: 'h2' | 'h3' | 'p'; inline: TInline[] }
  | { type: 'ul'; items: TInline[][] };

const SAFE_HREF = /^(https?:\/\/[^\s]+|\/[^\s]*|mailto:[^\s@]+@[^\s]+)$/;

export const parseInline = (text: string): TInline[] => {
  const out: TInline[] = [];
  const pattern = /\*\*([^*]+)\*\*|_([^_]+)_|\[([^\]]+)\]\(([^)\s]+)\)/g;
  let last = 0;
  for (const m of text.matchAll(pattern)) {
    if (m.index > last) out.push({ type: 'text', value: text.slice(last, m.index) });
    if (m[1] !== undefined) out.push({ type: 'strong', value: m[1] });
    else if (m[2] !== undefined) out.push({ type: 'em', value: m[2] });
    else if (m[3] !== undefined && m[4] !== undefined) {
      out.push(
        SAFE_HREF.test(m[4])
          ? { type: 'link', value: m[3], href: m[4] }
          : { type: 'text', value: m[3] },
      );
    }
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push({ type: 'text', value: text.slice(last) });
  return out;
};

export const parseMarkdown = (source: string): TBlock[] => {
  const blocks: TBlock[] = [];
  let paragraph: string[] = [];
  let list: string[] = [];
  const flush = () => {
    if (paragraph.length) blocks.push({ type: 'p', inline: parseInline(paragraph.join(' ')) });
    if (list.length) blocks.push({ type: 'ul', items: list.map(parseInline) });
    paragraph = [];
    list = [];
  };
  for (const raw of source.replace(/\r\n/g, '\n').split('\n')) {
    const line = raw.trim();
    if (!line) {
      flush();
      continue;
    }
    const heading = /^(#{2,3})\s+(.*)$/.exec(line);
    if (heading) {
      flush();
      blocks.push({ type: heading[1] === '##' ? 'h2' : 'h3', inline: parseInline(heading[2]!) });
      continue;
    }
    const item = /^[-*]\s+(.*)$/.exec(line);
    if (item) {
      if (paragraph.length) {
        blocks.push({ type: 'p', inline: parseInline(paragraph.join(' ')) });
        paragraph = [];
      }
      list.push(item[1]!);
      continue;
    }
    if (list.length) {
      blocks.push({ type: 'ul', items: list.map(parseInline) });
      list = [];
    }
    paragraph.push(line);
  }
  flush();
  return blocks;
};
