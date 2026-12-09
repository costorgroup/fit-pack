'use client';

import { Icon } from '@fitpack/ui-web';
import Link from 'next/link';
import { useHousehold } from '@/lib/household';
import { SBar, SPerson } from './styles';

export const personName = (p: { displayName: string | null; isOwner: boolean }) =>
  p.displayName ?? (p.isOwner ? 'Ja' : 'Član');

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('');

/**
 * "Prikaz za": whose plan, menu, calendar and deliveries the pages show (ADR 019). Hidden
 * until the customer adds someone to the household.
 */
export const PersonSwitcher = () => {
  const household = useHousehold();
  const people = household.data?.people ?? [];
  if (people.length < 2) return null;
  return (
    <SBar aria-label="Prikaz za osobu">
      <span>Prikaz za:</span>
      {people.map((p) => {
        const name = p.isOwner ? `${personName(p)} (ja)` : personName(p);
        const selected = p.isOwner ? !household.personId : household.personId === p.id;
        return (
          <SPerson
            key={p.id}
            type="button"
            aria-pressed={selected}
            onClick={() => household.setPerson(p.isOwner ? null : p.id)}
          >
            <i aria-hidden="true">{initials(personName(p))}</i>
            {name}
          </SPerson>
        );
      })}
      <Link href="/household" aria-label="Upravljaj domaćinstvom">
        <SPerson as="span">
          <i aria-hidden="true">
            <Icon name="users" size={16} />
          </i>
          Domaćinstvo
        </SPerson>
      </Link>
    </SBar>
  );
};
