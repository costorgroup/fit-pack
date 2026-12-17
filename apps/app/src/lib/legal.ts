'use client';

import { ApiError, unwrap } from '@fitpack/api-client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { api, LEGAL_REQUIRED_EVENT } from './api';
import { publicEnv } from './env';

export const LEGAL_STATUS_KEY = ['legal', 'status'] as const;
export const LEGAL_DOCUMENTS_KEY = ['legal', 'documents'] as const;

/** Website page of the version in force, for "open in a new tab". */
export const LEGAL_PAGE: Record<string, string> = {
  TERMS_AND_CONDITIONS: '/terms',
  PRIVACY_POLICY: '/privacy',
  COOKIE_POLICY: '/cookies',
};
export const legalPageUrl = (type: string) =>
  `${publicEnv.websiteUrl}${LEGAL_PAGE[type] ?? '/terms'}`;
export const versionPageUrl = (doc: { id: string; type: string }) =>
  `${publicEnv.websiteUrl}/legal${LEGAL_PAGE[doc.type] ?? '/terms'}/versions/${doc.id}`;

/** Documents in force (public; used at sign-up). */
export const useActiveLegalDocuments = () =>
  useQuery({
    queryKey: LEGAL_DOCUMENTS_KEY,
    queryFn: () => unwrap(api.GET('/v1/legal/documents')),
    staleTime: 60_000,
  });

/**
 * What the signed-in customer still has to confirm (ADR 037). Re-checked when the tab gets
 * focus and whenever any request answers LEGAL_ACCEPTANCE_REQUIRED (a version published while
 * the app was open).
 */
export const useLegalStatus = (enabled: boolean) => {
  const queryClient = useQueryClient();
  useEffect(() => {
    const onRequired = () => void queryClient.invalidateQueries({ queryKey: LEGAL_STATUS_KEY });
    window.addEventListener(LEGAL_REQUIRED_EVENT, onRequired);
    return () => window.removeEventListener(LEGAL_REQUIRED_EVENT, onRequired);
  }, [queryClient]);
  return useQuery({
    queryKey: LEGAL_STATUS_KEY,
    queryFn: () => unwrap(api.GET('/v1/legal/status')),
    enabled,
    staleTime: 5 * 60_000,
    refetchOnWindowFocus: true,
    retry: (count, error) => !(error instanceof ApiError && error.status < 500) && count < 2,
  });
};
