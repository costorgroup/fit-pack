import type { TProgram, TPublicPlans } from '@fitpack/api-client';

export type TPlanPricingProps = {
  plans: TPublicPlans | null;
  /** Diets for the switch, in display order; each belongs to a price group (ADR 040). */
  programs: TProgram[];
  /** Sign-up link for the call to action; `null` while sign-up is closed (no button). */
  registerUrl: string | null;
  /** The visitor closed the delivery note before. */
  noteHidden: boolean;
};

type TPrice = TPublicPlans['plans'][number]['prices'][number];

/** One length of a package, with or without weekends. */
export type TPlanItem = { key: string; title: string; description: string; prices: TPrice[] };
export type TPlanGroup = { title: string; items: TPlanItem[] };

export type TSavings = { separately: string; saved: string; percent: number };

export type TPackageItemProps = {
  item: TPlanItem;
  /** Against buying the days one by one; `null` for the one-day package. */
  savings: TSavings | null;
  registerUrl: string | null;
};
