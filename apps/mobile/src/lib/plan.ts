import { unwrap } from '@fitpack/api-client';
import { formatRsd } from '@fitpack/utils';
import { useQuery } from '@tanstack/react-query';
import type { Href } from 'expo-router';
import { api } from './api';

export const ONBOARDING_KEY = ['me', 'onboarding'] as const;

/** The flow resumes on its own from the server state, so every state opens the same route. */
export const onboardingRoute = (): Href => '/onboarding';

export const useOnboarding = () =>
  useQuery({ queryKey: ONBOARDING_KEY, queryFn: () => unwrap(api.GET('/v1/me/onboarding')) });

export const usePlanOptions = () =>
  useQuery({
    queryKey: ['me', 'plan-options'],
    queryFn: () => unwrap(api.GET('/v1/me/plan-options')),
  });

export const priceFrom = (amount: string | null | undefined) =>
  amount ? `od ${formatRsd(amount)}` : undefined;

/** Per-attempt Idempotency-Key (uniqueness per customer is all it needs; not a secret). */
export const newIdempotencyKey = () =>
  `m-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;

export const useOverview = (enabled = true) =>
  useQuery({
    queryKey: ['me', 'overview'],
    queryFn: () => unwrap(api.GET('/v1/me/overview')),
    enabled,
  });

export { groupFrom, intentFrom } from './parse';
