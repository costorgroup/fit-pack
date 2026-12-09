import { HUNDRED, roundMoney, type TDec, ZERO } from '../../catalog/calc/decimal.js';

/**
 * One requisition line (spec §12.2): shortage = demand + buffer − usable stock − incoming,
 * then rounded up to whole supplier packs (and the supplier's minimum order).
 */
export const procurementLine = (input: {
  demand: TDec;
  usableStock: TDec;
  incoming: TDec;
  bufferPercent: TDec;
  /** Pack size in the ingredient's canonical unit; null = no supplier offer. */
  packQuantity: TDec | null;
  minOrderPacks: number | null;
  /** Price per pack (net), null = unknown. */
  packPrice: TDec | null;
}) => {
  const buffer = input.demand.times(input.bufferPercent).div(HUNDRED);
  const raw = input.demand.plus(buffer).minus(input.usableStock).minus(input.incoming);
  const shortage = raw.gt(0) ? raw : ZERO;
  if (shortage.isZero() || !input.packQuantity || input.packQuantity.lte(0)) {
    return { buffer, shortage, packs: 0, cost: shortage.isZero() ? ZERO : null };
  }
  let packs = shortage.div(input.packQuantity).ceil().toNumber();
  if (input.minOrderPacks && packs < input.minOrderPacks) packs = input.minOrderPacks;
  return {
    buffer,
    shortage,
    packs,
    cost: input.packPrice ? roundMoney(input.packPrice.times(packs)) : null,
  };
};
