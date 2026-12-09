import { describe, expect, it } from 'vitest';
import { dec } from '../../catalog/calc/decimal.js';
import { newUnitCode } from './code39.js';
import { procurementLine } from './procurement.js';
import { allocateFefo, coverByDate } from './stock.js';

const at = (iso: string) => new Date(iso);

describe('FEFO allocation', () => {
  const lots = [
    { lotId: 'late', available: dec(1000), expiryDate: '2026-12-20', receivedAt: at('2026-11-20') },
    { lotId: 'soon', available: dec(300), expiryDate: '2026-12-02', receivedAt: at('2026-11-25') },
    {
      lotId: 'expired',
      available: dec(900),
      expiryDate: '2026-11-29',
      receivedAt: at('2026-11-10'),
    },
    { lotId: 'none', available: dec(500), expiryDate: null, receivedAt: at('2026-11-01') },
  ];

  it('uses the first-expiring usable lots and never expired ones', () => {
    const r = allocateFefo(lots, dec(1200), '2026-11-30');
    expect(r.allocations.map((a) => [a.lotId, a.quantity.toFixed(0)])).toEqual([
      ['soon', '300'],
      ['late', '900'],
    ]);
    expect(r.shortage.toFixed(0)).toBe('0');
  });

  it('reports the shortage when stock is not enough', () => {
    const r = allocateFefo(lots, dec(2000), '2026-12-10');
    expect(r.allocations.map((a) => a.lotId)).toEqual(['late', 'none']);
    expect(r.shortage.toFixed(0)).toBe('500');
  });

  it('lets a lot cover the days before it expires, but not after', () => {
    const spinach = [
      { lotId: 'a', available: dec(6000), expiryDate: '2026-12-01', receivedAt: at('2026-11-26') },
    ];
    const demand = new Map([
      ['2026-11-29', dec(400)],
      ['2026-12-01', dec(500)],
      ['2026-12-02', dec(700)],
      ['2026-12-03', dec(400)],
    ]);
    const r = coverByDate(spinach, demand);
    expect(r.covered.toFixed(0)).toBe('900');
    expect(r.uncovered.toFixed(0)).toBe('1100');
    // Input lots are not mutated.
    expect(spinach[0]!.available.toFixed(0)).toBe('6000');
  });
});

describe('procurement line', () => {
  it('matches the spec example: 8 000 g demand, 2 600 g stock, 1 kg packs at 850 RSD', () => {
    const r = procurementLine({
      demand: dec(8000),
      usableStock: dec(2600),
      incoming: dec(0),
      bufferPercent: dec(0),
      packQuantity: dec(1000),
      minOrderPacks: null,
      packPrice: dec(850),
    });
    expect(r.shortage.toFixed(0)).toBe('5400');
    expect(r.packs).toBe(6);
    expect(r.cost!.toFixed(2)).toBe('5100.00');
  });

  it('applies buffer, incoming orders and minimum order packs', () => {
    const r = procurementLine({
      demand: dec(1000),
      usableStock: dec(0),
      incoming: dec(500),
      bufferPercent: dec(10),
      packQuantity: dec(250),
      minOrderPacks: 4,
      packPrice: dec(100),
    });
    expect(r.shortage.toFixed(0)).toBe('600');
    expect(r.packs).toBe(4);
    const none = procurementLine({
      ...r,
      demand: dec(100),
      usableStock: dec(200),
      incoming: dec(0),
      bufferPercent: dec(0),
      packQuantity: dec(1),
      minOrderPacks: null,
      packPrice: null,
    });
    expect(none.packs).toBe(0);
  });
});

describe('unit codes', () => {
  it('are short, unambiguous and Code 39-safe', () => {
    expect(newUnitCode()).toMatch(/^U[0-9A-HJKMNP-TV-Z]{8}$/);
  });
});
