'use client';

import { type TOnboarding, unwrap } from '@fitpack/api-client';
import { formatRsd } from '@fitpack/utils';
import { useQuery } from '@tanstack/react-query';
import { api } from './api';

export const ONBOARDING_KEY = ['me', 'onboarding'] as const;
export const PLAN_OPTIONS_KEY = ['me', 'plan-options'] as const;

/** What can be configured at the saved address (server-decided). */
export const usePlanOptions = () =>
  useQuery({
    queryKey: PLAN_OPTIONS_KEY,
    queryFn: () => unwrap(api.GET('/v1/me/plan-options')),
  });

/** "od 3.990 RSD" style labels; amounts stay decimal strings end to end. */
export const priceFrom = (amount: string | null | undefined) =>
  amount ? `od ${formatRsd(amount)}` : undefined;

export type TStepProps = {
  onboarding: TOnboarding;
  /** Called with the server's answer after the step is saved. */
  onDone: (next: TOnboarding) => void;
  /** Open on the first screen, or on the last when coming back from the next step. */
  entry: 'start' | 'end';
  /** Back from the first screen (to the previous step); absent on the very first one. */
  onExit?: () => void;
  /** Reports the current screen so the top progress bar can fill within a section. */
  onProgress: (index: number, count: number) => void;
};
