import { ApiError, unwrap } from '@fitpack/api-client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { AppState } from 'react-native';
import { api, onLegalRequired } from './api';

export const LEGAL_STATUS_KEY = ['legal', 'status'] as const;
export const LEGAL_DOCUMENTS_KEY = ['legal', 'documents'] as const;

/** Documents in force (public; sign-up and settings). */
export const useActiveLegalDocuments = () =>
  useQuery({
    queryKey: LEGAL_DOCUMENTS_KEY,
    queryFn: () => unwrap(api.GET('/v1/legal/documents')),
    staleTime: 60_000,
  });

/**
 * What the signed-in customer still has to confirm (ADR 037): re-checked when the app comes
 * back to the foreground and whenever a request answers LEGAL_ACCEPTANCE_REQUIRED.
 */
export const useLegalStatus = (enabled: boolean) => {
  const queryClient = useQueryClient();
  useEffect(() => {
    const refresh = () => void queryClient.invalidateQueries({ queryKey: LEGAL_STATUS_KEY });
    const stop = onLegalRequired(refresh);
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh();
    });
    return () => {
      stop();
      sub.remove();
    };
  }, [queryClient]);
  return useQuery({
    queryKey: LEGAL_STATUS_KEY,
    queryFn: () => unwrap(api.GET('/v1/legal/status')),
    enabled,
    staleTime: 5 * 60_000,
    retry: (count, error) => !(error instanceof ApiError && error.status < 500) && count < 2,
  });
};
