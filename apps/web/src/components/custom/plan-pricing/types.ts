import type { TPublicPlans } from '@fitpack/api-client';

export type TPlanPricingProps = {
  plans: TPublicPlans | null;
  /** Sign-up link for the call to action; `null` while sign-up is closed (no button). */
  registerUrl: string | null;
};
