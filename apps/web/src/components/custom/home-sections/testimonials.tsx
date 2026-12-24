'use client';

import { useState } from 'react';
import { useText } from '../locale-provider';
import { TEXT } from './data';
import { SAuthors, SHead, SInner, SQuote, SSection } from './styles';
import type { TTestimonialsProps } from './types';

/** Statements published in admin (consent on file), one at a time; none = no section. */
export const HomeTestimonials = ({ testimonials }: TTestimonialsProps) => {
  const text = useText(TEXT).testimonials;
  const [index, setIndex] = useState(0);
  const current = testimonials[index] ?? testimonials[0];
  if (!current) return null;
  return (
    <SSection aria-labelledby="home-testimonials">
      <SInner>
        <SHead>
          <h2 id="home-testimonials">{text.title}</h2>
        </SHead>
        <SQuote aria-live="polite">
          <blockquote key={current.id}>{current.quote}</blockquote>
        </SQuote>
        <SAuthors aria-label={text.pick}>
          {testimonials.map((t) => (
            <li key={t.id}>
              <button
                type="button"
                aria-pressed={t.id === current.id}
                onClick={() => setIndex(testimonials.indexOf(t))}
              >
                <span aria-hidden="true">{t.authorName.slice(0, 1)}</span>
                <div>
                  <strong>{t.authorName}</strong>
                  {t.detail && <small>{t.detail}</small>}
                </div>
              </button>
            </li>
          ))}
        </SAuthors>
      </SInner>
    </SSection>
  );
};
