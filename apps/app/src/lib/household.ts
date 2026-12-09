'use client';

import { unwrap } from '@fitpack/api-client';
import { type QueryClient, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useSyncExternalStore } from 'react';
import { getActivePerson, setActivePerson, subscribeActivePerson } from './active-person';
import { api } from './api';

export const HOUSEHOLD_KEY = ['household'] as const;

/** Drops cached data of the previous person (the session and household list stay). */
const clearPersonData = (queryClient: QueryClient) => {
  queryClient.removeQueries({
    predicate: (q) => {
      const [first] = q.queryKey;
      return !(first === 'me' && q.queryKey.length === 1) && first !== 'household';
    },
  });
  void queryClient.invalidateQueries();
};

export const useActivePerson = () => {
  const queryClient = useQueryClient();
  const id = useSyncExternalStore(subscribeActivePerson, getActivePerson, () => null);
  const setPerson = useCallback(
    (next: string | null) => {
      if (next === getActivePerson()) return;
      setActivePerson(next);
      clearPersonData(queryClient);
    },
    [queryClient],
  );
  return { personId: id, setPerson };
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
