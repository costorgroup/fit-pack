import { unwrap } from '@fitpack/api-client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useSyncExternalStore } from 'react';
import { getActivePerson, setActivePerson, subscribeActivePerson } from './active-person';
import { api } from './api';

export const HOUSEHOLD_KEY = ['household'] as const;

export const useActivePerson = () => {
  const queryClient = useQueryClient();
  const personId = useSyncExternalStore(subscribeActivePerson, getActivePerson, getActivePerson);
  const setPerson = useCallback(
    (next: string | null) => {
      if (next === getActivePerson()) return;
      setActivePerson(next);
      // Drop the previous person's data; the session and household list stay.
      queryClient.removeQueries({
        predicate: (q) => {
          const [first] = q.queryKey;
          return !(first === 'me' && q.queryKey.length === 1) && first !== 'household';
        },
      });
      void queryClient.invalidateQueries();
    },
    [queryClient],
  );
  return { personId, setPerson };
};

export const useHousehold = () => {
  const query = useQuery({
    queryKey: HOUSEHOLD_KEY,
    queryFn: () => unwrap(api.GET('/v1/me/household')),
    staleTime: 30_000,
  });
  const { personId, setPerson } = useActivePerson();
  // A removed (or foreign) person falls back to the signed-in customer.
  useEffect(() => {
    if (personId && query.data && !query.data.people.some((p) => p.id === personId && !p.isOwner))
      setPerson(null);
  }, [personId, query.data, setPerson]);
  const active = query.data?.people.find((p) => (personId ? p.id === personId : p.isOwner)) ?? null;
  return { ...query, personId, setPerson, active };
};

export const personName = (p: { displayName: string | null; isOwner: boolean }) =>
  p.displayName ?? (p.isOwner ? 'Ja' : 'Član');

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('');
