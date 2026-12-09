'use client';

import { SFaq, SItem } from './styles';
import type { TFaqListProps } from './types';

/** Published FAQ grouped by category (managed in admin → Sadržaj sajta). */
export const FaqList = ({ entries }: TFaqListProps) => {
  const categories = [...new Set(entries.map((e) => e.category))];
  return (
    <SFaq>
      <h1>Česta pitanja</h1>
      {entries.length === 0 && <p>Pitanja uskoro objavljujemo.</p>}
      {categories.map((c) => (
        <section key={c} aria-label={c}>
          <h2>{c}</h2>
          {entries
            .filter((e) => e.category === c)
            .map((e) => (
              <SItem key={e.id}>
                <summary>{e.question}</summary>
                <p>{e.answer}</p>
              </SItem>
            ))}
        </section>
      ))}
    </SFaq>
  );
};
