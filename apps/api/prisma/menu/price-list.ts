import type { TCalorieTier } from '../../src/modules/catalog/calc/calorie-levels.js';
import type { TPriceGroup } from '../../src/modules/pricing/calc/price-group.js';

/** RSD per day with meals, VAT included: test day, one week, three weeks (ADR 040). */
type TPerDay = Record<'TRIAL1' | 'W1' | 'W3', number>;
type TList = Record<TPriceGroup, Record<TCalorieTier, TPerDay>>;
const day = (TRIAL1: number, W1: number, W3: number): TPerDay => ({ TRIAL1, W1, W3 });

/** Approved by the product owner on 2026-12-23. The kind is that of the package. */
export const PRICE_LIST: Record<'FULL_DAY' | 'PARTIAL', TList> = {
  FULL_DAY: {
    STANDARD: {
      KCAL_1300: day(2800, 2550, 2400),
      KCAL_1600: day(3050, 2750, 2600),
      KCAL_2000: day(3300, 3000, 2850),
      KCAL_2600: day(3750, 3400, 3250),
      KCAL_3000: day(4050, 3700, 3500),
    },
    PLUS: {
      KCAL_1300: day(3050, 2750, 2600),
      KCAL_1600: day(3300, 3000, 2850),
      KCAL_2000: day(3650, 3300, 3150),
      KCAL_2600: day(4200, 3800, 3600),
      KCAL_3000: day(4550, 4150, 3950),
    },
  },
  // Two main meals and a snack: about 70 % of the full day.
  PARTIAL: {
    STANDARD: {
      KCAL_1300: day(2000, 1800, 1700),
      KCAL_1600: day(2100, 1900, 1800),
      KCAL_2000: day(2300, 2100, 2000),
      KCAL_2600: day(2650, 2400, 2300),
      KCAL_3000: day(2850, 2600, 2450),
    },
    PLUS: {
      KCAL_1300: day(2100, 1900, 1800),
      KCAL_1600: day(2300, 2100, 2000),
      KCAL_2000: day(2550, 2300, 2200),
      KCAL_2600: day(2900, 2650, 2500),
      KCAL_3000: day(3200, 2900, 2750),
    },
  },
};

/** Estimated costs of the kitchen, RSD without VAT, at about 40 customers a day. */
export const COSTS = {
  laborPerMeal: '80',
  energyPerMeal: '12',
  packingPerMeal: '12',
  deliveryCostPerDrop: '220',
  paymentFeePercent: '2',
  wasteAllowancePercent: '7',
  overheadPerMeal: '40',
  minContributionMarginPercent: '15',
};
