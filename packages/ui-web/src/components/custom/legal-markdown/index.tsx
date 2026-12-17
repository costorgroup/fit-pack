import { parseMarkdown, type TInline } from '@fitpack/utils';
import type { ReactNode } from 'react';
import { SDocument } from './styles';
import type { TLegalMarkdownProps } from './types';

const inline = (parts: TInline[]): ReactNode[] =>
  parts.map((p, i) => {
    if (p.type === 'strong') return <strong key={i}>{p.value}</strong>;
    if (p.type === 'em') return <em key={i}>{p.value}</em>;
    if (p.type === 'link') {
      const external = /^https?:/.test(p.href);
      return (
        <a
          key={i}
          href={p.href}
          {...(external ? { rel: 'noopener noreferrer', target: '_blank' } : {})}
        >
          {p.value}
        </a>
      );
    }
    return p.value;
  });

/** A legal text from the safe Markdown subset: tokens become elements, nothing is HTML. */
export const LegalMarkdown = ({ content, nested = false, className }: TLegalMarkdownProps) => (
  <SDocument className={className}>
    {parseMarkdown(content).map((block, i) => {
      if (block.type === 'ul') {
        return (
          <ul key={i}>
            {block.items.map((item, j) => (
              <li key={j}>{inline(item)}</li>
            ))}
          </ul>
        );
      }
      const Tag = nested ? ({ h2: 'h3', h3: 'h4', p: 'p' } as const)[block.type] : block.type;
      return <Tag key={i}>{inline(block.inline)}</Tag>;
    })}
  </SDocument>
);

LegalMarkdown.displayName = 'LegalMarkdown';
