'use client';

import { Icon } from '@fitpack/ui-web';
import { useEffect, useRef, useState } from 'react';
import { FOOTER_HEIGHT, SMore, SMoreEnd } from './styles';

/** Fades the last visible line and offers a jump while a part of the screen is still below. */
export const MoreBelow = () => {
  const end = useRef<HTMLSpanElement>(null);
  const [isMore, setIsMore] = useState(false);

  useEffect(() => {
    const target = end.current;
    if (!target) return;
    const observer = new IntersectionObserver(
      ([entry]) => setIsMore(!!entry && !entry.isIntersecting && entry.boundingClientRect.top > 0),
      { rootMargin: `0px 0px -${FOOTER_HEIGHT}px 0px` },
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, []);

  return (
    <>
      <SMoreEnd ref={end} aria-hidden="true" />
      <SMore data-visible={isMore}>
        <button
          type="button"
          tabIndex={-1}
          aria-hidden="true"
          onClick={() =>
            window.scrollBy({
              top: window.innerHeight * 0.6,
              behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
                ? 'auto'
                : 'smooth',
            })
          }
        >
          Još opcija
          <Icon name="chevronDown" size={18} strokeWidth={2.5} />
        </button>
      </SMore>
    </>
  );
};
