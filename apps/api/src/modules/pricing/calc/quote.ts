import { HUNDRED, roundMoney, ZERO, type TDec } from '../../catalog/calc/decimal.js';
import { splitVat } from './margin.js';

export type TPromotionTerms = {
  code: string;
  kind: 'PERCENT' | 'FIXED';
  value: TDec;
  maxDiscountAmount: TDec | null;
  minSubtotal: TDec | null;
};

export type TQuoteWarning =
  | 'PROMO_MIN_SUBTOTAL'
  | 'PROMO_CAPPED_MAX_DISCOUNT'
  | 'PROMO_CAPPED_BY_MARGIN'
  | 'PROMO_MARGIN_UNKNOWN';

export type TQuoteAmounts = {
  packageAmount: TDec;
  deliverySurcharge: TDec;
  subtotal: TDec;
  discount: TDec;
  total: TDec;
  net: TDec;
  vat: TDec;
  warnings: TQuoteWarning[];
};

/**
 * Deterministic quote arithmetic (ADR 008). Gross amounts; one VAT rate for the order.
 * A promotion never silently breaks the margin floor: the discount is capped and a warning
 * says so (spec §7.4). `minGross` is the lowest total that keeps the minimum margin (null =
 * unknown cost, in which case no promotional discount is given).
 */
export const computeQuoteAmounts = (input: {
  packageGross: TDec;
  vatRatePercent: TDec;
  surchargePerDrop: TDec;
  dropCount: number;
  promotion: TPromotionTerms | null;
  minGross: TDec | null;
}): TQuoteAmounts => {
  const packageAmount = roundMoney(input.packageGross);
  const deliverySurcharge = roundMoney(input.surchargePerDrop.times(input.dropCount));
  const subtotal = packageAmount.plus(deliverySurcharge);
  const warnings: TQuoteWarning[] = [];
  let discount = ZERO;
  const promo = input.promotion;
  if (promo) {
    if (promo.minSubtotal && subtotal.lt(promo.minSubtotal)) {
      warnings.push('PROMO_MIN_SUBTOTAL');
    } else if (!input.minGross) {
      warnings.push('PROMO_MARGIN_UNKNOWN');
    } else {
      discount =
        promo.kind === 'PERCENT'
          ? roundMoney(subtotal.times(promo.value).div(HUNDRED))
          : roundMoney(promo.value);
      if (promo.maxDiscountAmount && discount.gt(promo.maxDiscountAmount)) {
        discount = roundMoney(promo.maxDiscountAmount);
        warnings.push('PROMO_CAPPED_MAX_DISCOUNT');
      }
      const room = subtotal.minus(input.minGross);
      const allowed = room.gt(ZERO) ? room : ZERO;
      if (discount.gt(allowed)) {
        discount = roundMoney(allowed);
        warnings.push('PROMO_CAPPED_BY_MARGIN');
      }
      if (discount.gt(subtotal)) discount = subtotal;
    }
  }
  const total = subtotal.minus(discount);
  const { net, vat } = splitVat(total, input.vatRatePercent);
  return { packageAmount, deliverySurcharge, subtotal, discount, total, net, vat, warnings };
};
