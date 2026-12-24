'use client';

import { useHref, useText } from '../locale-provider';
import { SCityLink, SNav } from './styles';
import type { TCitySwitcherProps } from './types';

const LABEL = { sr: 'Grad', en: 'City' };

/** City choice for public prices and menus; hidden while only one city is live. */
export const CitySwitcher = ({ cities, current, path }: TCitySwitcherProps) => {
  const label = useText(LABEL);
  const href = useHref();
  if (cities.length < 2) return null;
  return (
    <SNav aria-label={label}>
      <span>{label}:</span>
      {cities.map((c) => (
        <SCityLink
          key={c.slug}
          href={href(`${path}?grad=${c.slug}`)}
          aria-current={c.slug === current ? 'page' : undefined}
          scroll={false}
        >
          {c.name}
        </SCityLink>
      ))}
    </SNav>
  );
};
