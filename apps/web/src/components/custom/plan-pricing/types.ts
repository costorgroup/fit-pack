import type { TPublicPlans } from '@fitpack/api-client';

export type TPlanPricingProps = {
  plans: TPublicPlans | null;
  /** Customer web app URL for the call to action. */
  appUrl: string;
};
