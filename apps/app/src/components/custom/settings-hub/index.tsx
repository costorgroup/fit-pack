'use client';

import { unwrap } from '@fitpack/api-client';
import { searchSettings } from '@fitpack/contracts';
import { Avatar, Badge, Button, Icon, Modal } from '@fitpack/ui-web';
import { formatRsd } from '@fitpack/utils';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useId, useState } from 'react';
import { api } from '@/lib/api';
import { useHousehold } from '@/lib/household';
import { useSession, useSetSession } from '@/lib/session';
import { WEB_SETTINGS_GROUPS } from './data';
import {
  SChevron,
  SEmpty,
  SGroup,
  SHeader,
  SList,
  SPage,
  SRowButton,
  SRowLink,
  SRowText,
  SSearch,
  SStat,
  SStats,
  STile,
} from './styles';
import type { TSettingsLink } from './types';

const Row = ({ item, detail }: { item: TSettingsLink; detail?: string }) => (
  <li>
    <SRowLink href={item.href}>
      <STile aria-hidden="true">
        <Icon name={item.icon} size={18} />
      </STile>
      <SRowText>
        {item.label}
        {detail && <small>{detail}</small>}
      </SRowText>
      <SChevron aria-hidden="true">
        <Icon name="chevronRight" size={18} />
      </SChevron>
    </SRowLink>
  </li>
);

/**
 * Profil (ADR 022): who you are and a few numbers on top, then every setting grouped like the
 * mobile app (with search). Each row opens its own page.
 */
export const SettingsHub = () => {
  const router = useRouter();
  const { data: me } = useSession();
  const setSession = useSetSession();
  const household = useHousehold();
  const searchId = useId();
  const [query, setQuery] = useState('');
  const [confirmLogout, setConfirmLogout] = useState(false);
  const overview = useQuery({
    queryKey: ['me', 'overview'],
    queryFn: () => unwrap(api.GET('/v1/me/overview')),
    enabled: !!me,
  });
  const credit = useQuery({
    queryKey: ['me', 'credit'],
    queryFn: () => unwrap(api.GET('/v1/me/credit')),
    enabled: !!me,
  });
  const logout = useMutation({
    mutationFn: () => unwrap(api.POST('/v1/auth/logout', { body: {} })),
    onSettled: () => {
      setSession(null);
      router.replace('/login');
    },
  });
  if (!me) return null;
  const results = query.trim() ? searchSettings(WEB_SETTINGS_GROUPS, query) : null;
  const others = Math.max(0, (household.data?.people.length ?? 1) - 1);

  return (
    <SPage>
      <SHeader>
        <Avatar name={me.displayName ?? me.email} size="lg" />
        <div>
          <h1>{me.displayName ?? 'Vaš nalog'}</h1>
          <p>{me.email}</p>
          {!me.emailVerified && <Badge tone="warning">E-pošta nije potvrđena</Badge>}
        </div>
      </SHeader>
      <SStats aria-label="Ukratko">
        <SStat href="/plans">
          <strong>{overview.data?.subscription ? 'Aktivan' : 'Nije aktivan'}</strong>
          <span>Plan</span>
        </SStat>
        <SStat href="/household">
          <strong>{others ? `+${others}` : '—'}</strong>
          <span>Domaćinstvo</span>
        </SStat>
        <SStat href="/billing">
          <strong>{credit.data ? formatRsd(credit.data.balance) : '—'}</strong>
          <span>Kredit</span>
        </SStat>
      </SStats>

      <SSearch htmlFor={searchId}>
        <Icon name="search" size={20} aria-hidden="true" />
        <input
          id={searchId}
          type="search"
          placeholder="Pretraži podešavanja"
          aria-label="Pretraži podešavanja"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </SSearch>

      {results ? (
        results.length ? (
          <SList aria-label="Rezultati pretrage">
            {results.map(({ item, group }) => (
              <Row key={item.key} item={item} detail={group.title} />
            ))}
          </SList>
        ) : (
          <SEmpty role="status">Nema podešavanja za „{query.trim()}”. Probajte drugu reč.</SEmpty>
        )
      ) : (
        <>
          {WEB_SETTINGS_GROUPS.map((group) => (
            <SGroup key={group.title} aria-label={group.title}>
              <h2>{group.title}</h2>
              <SList>
                {group.items.map((item) => (
                  <Row key={item.key} item={item} />
                ))}
              </SList>
            </SGroup>
          ))}
          <SList>
            <li>
              <SRowButton type="button" onClick={() => setConfirmLogout(true)}>
                <STile $danger aria-hidden="true">
                  <Icon name="logout" size={18} />
                </STile>
                <SRowText>Odjavi se</SRowText>
              </SRowButton>
            </li>
          </SList>
        </>
      )}

      <Modal
        open={confirmLogout}
        onClose={() => setConfirmLogout(false)}
        role="alertdialog"
        size="sm"
        title="Odjaviti se?"
        description={`Odjavljujemo ${me.email} sa ovog pregledača.`}
        actions={
          <>
            <Button variant="secondary" onClick={() => setConfirmLogout(false)} data-autofocus>
              Otkaži
            </Button>
            <Button variant="danger" onClick={() => logout.mutate()} loading={logout.isPending}>
              Odjavi se
            </Button>
          </>
        }
      />
    </SPage>
  );
};
