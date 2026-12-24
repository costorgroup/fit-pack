import type { TInline } from '@fitpack/utils';
import type { ReactNode } from 'react';

/** Bold, italic and links of the safe Markdown subset. */
export const inline = (parts: TInline[]): ReactNode[] =>
  parts.map((p, i) => {
    if (p.type === 'strong') return <strong key={i}>{p.value}</strong>;
    if (p.type === 'em') return <em key={i}>{p.value}</em>;
    if (p.type === 'link') {
      const external = p.href.startsWith('http');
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
