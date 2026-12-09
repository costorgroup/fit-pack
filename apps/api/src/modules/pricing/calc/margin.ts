import { Dec, dec, HUNDRED, ONE, roundMoney, ZERO, type TDec } from '../../catalog/calc/decimal.js';

/**
 * Cost layers and margins for one package price (spec §8.2, ADR 008). All amounts in RSD;
 * costs are net of VAT, the selling price is gross. Rounding happens once, on output.
 */
export type TCostAssumptions = {
  laborPerMeal: TDec;
  energyPerMeal: TDec;
  packingPerMeal: TDec;
  deliveryCostPerDrop: TDec;
  paymentFeePercent: TDec;
  wasteAllowancePercent: TDec;
  overheadPerMeal: TDec;
  minContributionMarginPercent: TDec;
};

export type TMarginStatus = 'OK' | 'BELOW_MIN' | 'LOSS' | 'COST_UNKNOWN';

export type TMarginInput = {
  /** Gross amount the customer pays for the package (VAT included). */
  gross: TDec;
  vatRatePercent: TDec;
  mealCount: number;
  dropCount: number;
  /** Food + food-contact packaging for all meals (null = unknown for a slot). */
  materialCost: TDec | null;
  assumptions: TCostAssumptions | null;
};

export type TMarginResult = {
  status: TMarginStatus;
  net: string;
  vat: string;
  material: string | null;
  waste: string | null;
  preparation: string | null;
  packing: string | null;
  delivery: string | null;
  payment: string | null;
  variableCost: string | null;
  contribution: string | null;
  contributionPercent: string | null;
  overhead: string | null;
  operatingMargin: string | null;
  minContributionPercent: string | null;
  /** Lowest gross price that still meets the minimum contribution margin. */
  minGross: string | null;
};

/** Net-of-VAT amount, rounded to para; VAT is the remainder so net + VAT = gross exactly. */
export const splitVat = (gross: TDec, vatRatePercent: TDec) => {
  const net = roundMoney(gross.div(ONE.plus(vatRatePercent.div(HUNDRED))));
  return { net, vat: gross.minus(net) };
};

const pct = (value: TDec) => value.div(HUNDRED);

/** Variable cost that does not depend on the price (everything except the payment fee). */
const fixedVariableCost = (input: Omit<TMarginInput, 'gross'>) => {
  const a = input.assumptions!;
  const material = input.materialCost!;
  const meals = dec(input.mealCount);
  const waste = material.times(pct(a.wasteAllowancePercent));
  const preparation = meals.times(a.laborPerMeal.plus(a.energyPerMeal));
  const packing = meals.times(a.packingPerMeal);
  const delivery = dec(input.dropCount).times(a.deliveryCostPerDrop);
  return {
    waste,
    preparation,
    packing,
    delivery,
    total: material.plus(waste).plus(preparation).plus(packing).plus(delivery),
  };
};

/**
 * Minimum gross g with contribution / net ≥ m, where net = g / (1 + v) and the payment fee
 * is p·g:  g ≥ V₀ / ((1 − m) / (1 + v) − p). Null when no price can reach the margin.
 */
export const minGrossForMargin = (input: Omit<TMarginInput, 'gross'>): TDec | null => {
  if (!input.assumptions || !input.materialCost) return null;
  const a = input.assumptions;
  const v0 = fixedVariableCost(input).total;
  const denominator = ONE.minus(pct(a.minContributionMarginPercent))
    .div(ONE.plus(pct(input.vatRatePercent)))
    .minus(pct(a.paymentFeePercent));
  if (denominator.lte(ZERO)) return null;
  return v0.div(denominator).toDecimalPlaces(2, Dec.ROUND_UP);
};

export const evaluateMargin = (input: TMarginInput): TMarginResult => {
  const { net, vat } = splitVat(input.gross, input.vatRatePercent);
  const money = (v: TDec) => roundMoney(v).toFixed(2);
  if (!input.assumptions || !input.materialCost) {
    return {
      status: 'COST_UNKNOWN',
      net: money(net),
      vat: money(vat),
      material: input.materialCost ? money(input.materialCost) : null,
      waste: null,
      preparation: null,
      packing: null,
      delivery: null,
      payment: null,
      variableCost: null,
      contribution: null,
      contributionPercent: null,
      overhead: null,
      operatingMargin: null,
      minContributionPercent: input.assumptions
        ? input.assumptions.minContributionMarginPercent.toFixed(2)
        : null,
      minGross: null,
    };
  }
  const a = input.assumptions;
  const fixed = fixedVariableCost(input);
  const payment = input.gross.times(pct(a.paymentFeePercent));
  const variable = fixed.total.plus(payment);
  const contribution = net.minus(variable);
  const contributionPercent = net.gt(ZERO) ? contribution.div(net).times(HUNDRED) : ZERO;
  const overhead = dec(input.mealCount).times(a.overheadPerMeal);
  const status: TMarginStatus = contribution.lt(ZERO)
    ? 'LOSS'
    : contributionPercent.lt(a.minContributionMarginPercent)
      ? 'BELOW_MIN'
      : 'OK';
  const minGross = minGrossForMargin(input);
  return {
    status,
    net: money(net),
    vat: money(vat),
    material: money(input.materialCost),
    waste: money(fixed.waste),
    preparation: money(fixed.preparation),
    packing: money(fixed.packing),
    delivery: money(fixed.delivery),
    payment: money(payment),
    variableCost: money(variable),
    contribution: money(contribution),
    contributionPercent: contributionPercent.toDecimalPlaces(2, Dec.ROUND_HALF_UP).toFixed(2),
    overhead: money(overhead),
    operatingMargin: money(contribution.minus(overhead)),
    minContributionPercent: a.minContributionMarginPercent.toFixed(2),
    minGross: minGross ? minGross.toFixed(2) : null,
  };
};
