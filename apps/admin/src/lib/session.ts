'use client';

import { ApiError, type TMe, unwrap } from '@fitpack/api-client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { api, SESSION_EXPIRED_EVENT } from './api';

export const ME_QUERY_KEY = ['admin', 'me'] as const;

/** Current user, or null when signed out. */
const fetchMe = async (): Promise<TMe | null> => {
  try {
    return await unwrap(api.GET('/v1/me'));
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return null;
    throw error;
  }
};

export const useSession = () => {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ME_QUERY_KEY,
    queryFn: fetchMe,
    staleTime: 60_000,
    retry: false,
  });

  useEffect(() => {
    const onExpired = () => queryClient.setQueryData(ME_QUERY_KEY, null);
    window.addEventListener(SESSION_EXPIRED_EVENT, onExpired);
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, onExpired);
  }, [queryClient]);

  return query;
};

export const useSetSession = () => {
  const queryClient = useQueryClient();
  return (me: TMe | null) => {
    if (me === null) queryClient.clear();
    queryClient.setQueryData(ME_QUERY_KEY, me);
  };
};

/** On sign-in pages: leave for the app when a session already exists. */
export const useRedirectIfSignedIn = (navigate: (me: TMe) => void) => {
  const { data } = useSession();
  useEffect(() => {
    if (data) navigate(data);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);
};

/** True when the signed-in staff member holds the permission (UI hint; the API enforces). */
export const useCan = () => {
  const { data } = useSession();
  return (permission?: string) => !permission || !!data?.permissions.includes(permission);
};
