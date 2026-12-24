'use client';

import { type TOnboarding, unwrap } from '@fitpack/api-client';
import { formatRsd } from '@fitpack/utils';
import { useQuery } from '@tanstack/react-query';
import { api } from './api';

export const ONBOARDING_KEY = ['me', 'onboarding'] as const;
export const PLAN_OPTIONS_KEY = ['me', 'plan-options'] as const;

/** What can be configured at the saved address (server-decided). */
export const usePlanOptions = (enabled = true) =>
  useQuery({
    queryKey: PLAN_OPTIONS_KEY,
    queryFn: () => unwrap(api.GET('/v1/me/plan-options')),
    enabled,
  });

/** "od 3.990 RSD" style labels; amounts stay decimal strings end to end. */
export const priceFrom = (amount: string | null | undefined) =>
  amount ? `od ${formatRsd(amount)}` : undefined;

export type TStepProps = {
  /** The saved step this is, e.g. `PROFILE`. */
  step: string;
  onboarding: TOnboarding;
  /** Called with the server's answer after the step is saved. */
  onDone: (next: TOnboarding) => void;
  /** `start`, `end` (coming back from the next step) or the key of one screen. */
  entry: string;
  /** Back from the first screen (to the previous step); absent on the very first one. */
  onExit?: () => void;
  /** Reports the screens of the step and the open one to the stepper, which can go back to one. */
  onProgress: (step: string, index: number, keys: string[], go: (index: number) => void) => void;
};
