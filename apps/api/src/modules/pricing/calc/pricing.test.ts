import { describe, expect, it } from 'vitest';
import { dec } from '../../catalog/calc/decimal.js';
import { evaluateMargin, minGrossForMargin, splitVat, type TCostAssumptions } from './margin.js';
import { computeQuoteAmounts } from './quote.js';
import {
  consumptionDates,
  firstConsumptionDate,
  groupDrops,
  referenceDropCount,
  weekdaysFor,
} from './schedule.js';

describe('schedule', () => {
  it('maps days per week to weekdays', () => {
    expect(weekdaysFor(5)).toEqual([1, 2, 3, 4, 5]);
    expect(weekdaysFor(7)).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  it('finds the first consumption date after the lead time on a scheduled weekday', () => {
    const now = new Date('2026-11-25T09:00:00Z'); // Wednesday 10:00 local
    // 48 h → Friday 10:00; Friday midnight is too early, the weekend is off for 5 days/week.
    expect(firstConsumptionDate({ now, leadHours: 48, daysPerWeek: 5 })).toBe('2026-11-30');
    expect(firstConsumptionDate({ now, leadHours: 48, daysPerWeek: 7 })).toBe('2026-11-28');
    expect(firstConsumptionDate({ now, leadHours: 0, daysPerWeek: 7 })).toBe('2026-11-26');
  });

  it('lists scheduled consumption dates', () => {
    expect(consumptionDates('2026-11-30', 7, 5)).toEqual([
      '2026-11-30',
      '2026-12-01',
      '2026-12-02',
      '2026-12-03',
      '2026-12-04',
      '2026-12-07',
      '2026-12-08',
    ]);
  });

  it('groups drops per mode; two-day drops never span a gap', () => {
    const weekdays = consumptionDates('2026-11-30', 10, 5);
    expect(groupDrops(weekdays, 'DAILY')).toHaveLength(10);
    expect(groupDrops(weekdays, 'MULTIPLE_DAILY', 2)).toHaveLength(20);
    const pairs = groupDrops(weekdays, 'EVERY_TWO_DAYS');
    expect(pairs.map((d) => d.consumptionDates)).toEqual([
      ['2026-11-30', '2026-12-01'],
      ['2026-12-02', '2026-12-03'],
      ['2026-12-04'],
      ['2026-12-07', '2026-12-08'],
      ['2026-12-09', '2026-12-10'],
      ['2026-12-11'],
    ]);
    expect(referenceDropCount(10, 7, 'EVERY_TWO_DAYS', 1)).toBe(5);
    expect(referenceDropCount(5, 5, 'EVERY_TWO_DAYS', 1)).toBe(3);
  });
});

describe('delivery beyond 5 km (ADR 045)', () => {
  it.each<[number, 5 | 7, string]>([
    [1, 7, '100.00'],
    [5, 5, '500.00'],
    [7, 7, '700.00'],
    [15, 5, '1500.00'],
    [21, 7, '2100.00'],
  ])('%i days with meals at %i days a week cost %s more', (days, perWeek, extra) => {
    const drops = groupDrops(consumptionDates('2026-11-30', days, perWeek), 'DAILY');
    const total = (surcharge: string) =>
      computeQuoteAmounts({
        packageGross: dec('15000'),
        vatRatePercent: dec('20'),
        surchargePerDrop: dec(surcharge),
        dropCount: drops.length,
        promotion: null,
        minGross: null,
      }).total;
    expect(total('100').minus(total('0')).toFixed(2)).toBe(extra);
  });
});

const assumptions: TCostAssumptions = {
  laborPerMeal: dec('50'),
  energyPerMeal: dec('10'),
  packingPerMeal: dec('20'),
  deliveryCostPerDrop: dec('150'),
  paymentFeePercent: dec('2'),
  wasteAllowancePercent: dec('5'),
  overheadPerMeal: dec('40'),
  minContributionMarginPercent: dec('25'),
};
const base = {
  vatRatePercent: dec('20'),
  mealCount: 10,
  dropCount: 5,
  materialCost: dec('2000'),
  assumptions,
};

describe('margin', () => {
  it('splits VAT so that net + VAT equals gross', () => {
    const { net, vat } = splitVat(dec('999.99'), dec('20'));
    expect(net.toFixed(2)).toBe('833.33');
    expect(net.plus(vat).toFixed(2)).toBe('999.99');
  });

  it('computes every cost layer, contribution and operating margin', () => {
    const r = evaluateMargin({ ...base, gross: dec('6000') });
    expect(r).toMatchObject({
      net: '5000.00',
      vat: '1000.00',
      material: '2000.00',
      waste: '100.00',
      preparation: '600.00',
      packing: '200.00',
      delivery: '750.00',
      payment: '120.00',
      variableCost: '3770.00',
      contribution: '1230.00',
      contributionPercent: '24.60',
      overhead: '400.00',
      operatingMargin: '830.00',
      status: 'BELOW_MIN',
      minGross: '6033.06',
    });
  });

  it('finds the exact minimum gross for the margin floor', () => {
    const min = minGrossForMargin(base)!;
    expect(min.toFixed(2)).toBe('6033.06');
    expect(evaluateMargin({ ...base, gross: min }).status).toBe('OK');
    expect(evaluateMargin({ ...base, gross: min.minus('0.05') }).status).toBe('BELOW_MIN');
  });

  it('flags losses and unknown costs instead of inventing numbers', () => {
    expect(evaluateMargin({ ...base, gross: dec('3000') }).status).toBe('LOSS');
    const unknown = evaluateMargin({ ...base, gross: dec('6000'), materialCost: null });
    expect(unknown.status).toBe('COST_UNKNOWN');
    expect(unknown.contribution).toBeNull();
  });
});

describe('quote amounts', () => {
  const quote = (
    promotion: Parameters<typeof computeQuoteAmounts>[0]['promotion'],
    min = '6033.06',
  ) =>
    computeQuoteAmounts({
      packageGross: dec('6000'),
      vatRatePercent: dec('20'),
      surchargePerDrop: dec('50'),
      dropCount: 5,
      promotion,
      minGross: min ? dec(min) : null,
    });

  it('adds the zone surcharge per drop and splits VAT', () => {
    const q = quote(null);
    expect(q.subtotal.toFixed(2)).toBe('6250.00');
    expect(q.total.toFixed(2)).toBe('6250.00');
    expect(q.net.toFixed(2)).toBe('5208.33');
    expect(q.vat.toFixed(2)).toBe('1041.67');
  });

  it('caps a promotion at the margin floor and says so', () => {
    const q = quote({
      code: 'DESET',
      kind: 'PERCENT',
      value: dec('10'),
      maxDiscountAmount: null,
      minSubtotal: null,
    });
    expect(q.discount.toFixed(2)).toBe('216.94');
    expect(q.total.toFixed(2)).toBe('6033.06');
    expect(q.warnings).toEqual(['PROMO_CAPPED_BY_MARGIN']);
  });

  it('applies fixed discounts, max caps and minimum subtotals', () => {
    const fixed = quote({
      code: 'STO',
      kind: 'FIXED',
      value: dec('100'),
      maxDiscountAmount: null,
      minSubtotal: null,
    });
    expect(fixed.total.toFixed(2)).toBe('6150.00');
    const capped = quote({
      code: 'MAX',
      kind: 'PERCENT',
      value: dec('50'),
      maxDiscountAmount: dec('150'),
      minSubtotal: null,
    });
    expect(capped.discount.toFixed(2)).toBe('150.00');
    expect(capped.warnings).toEqual(['PROMO_CAPPED_MAX_DISCOUNT']);
    const small = quote({
      code: 'MIN',
      kind: 'FIXED',
      value: dec('100'),
      maxDiscountAmount: null,
      minSubtotal: dec('7000'),
    });
    expect(small.discount.toFixed(2)).toBe('0.00');
    expect(small.warnings).toEqual(['PROMO_MIN_SUBTOTAL']);
  });

  it('gives no discount when the cost (and so the margin floor) is unknown', () => {
    const q = quote(
      { code: 'X', kind: 'FIXED', value: dec('100'), maxDiscountAmount: null, minSubtotal: null },
      '',
    );
    expect(q.discount.toFixed(2)).toBe('0.00');
    expect(q.warnings).toEqual(['PROMO_MARGIN_UNKNOWN']);
  });
});
