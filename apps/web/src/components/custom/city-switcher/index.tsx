'use client';

import type { Route } from 'next';
import { SCityLink, SNav } from './styles';
import type { TCitySwitcherProps } from './types';

/** City choice for public prices and menus; hidden while only one city is live. */
export const CitySwitcher = ({ cities, current, path }: TCitySwitcherProps) => {
  if (cities.length < 2) return null;
  return (
    <SNav aria-label="Grad">
      <span>Grad:</span>
      {cities.map((c) => (
        <SCityLink
          key={c.slug}
          href={`${path}?grad=${c.slug}` as Route}
          aria-current={c.slug === current ? 'page' : undefined}
          scroll={false}
        >
          {c.name}
        </SCityLink>
      ))}
    </SNav>
  );
};
