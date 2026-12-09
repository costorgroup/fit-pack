import { describe, expect, it } from 'vitest';
import { batchCost, chooseOffer, portionCost } from './cost.js';
import { dec } from './decimal.js';
import { ingredient, line, offer, recipe, subLine } from './fixtures.js';
import type { TIssue, TPortionModel } from './model.js';

// Spec §20.4 #1: one ingredient priced per kg, one per litre, one per piece.
const chicken = ingredient('Pileći file', 'G', { offers: [offer('850.00', '1', 'KG')] });
const oil = ingredient('Maslinovo ulje', 'ML', { offers: [offer('1200.00', '1', 'L')] });
const eggs = ingredient('Jaja', 'PIECE', {
  pieceWeightG: dec(60),
  offers: [offer('540.00', '30', 'PIECE')],
});

const portion = (tier: 'STANDARD' | 'LARGE', multiplier: string, box: string): TPortionModel => ({
  portionId: tier,
  tier,
  multiplier: dec(multiplier),
  finishedWeightGrams: null,
  packaging: [
    {
      skuId: 'box',
      code: 'BOX',
      name: 'Posuda',
      quantity: dec(1),
      priceId: 'pp',
      unitAmount: dec(box),
    },
  ],
});

describe('recipe cost', () => {
  const model = recipe('Piletina sa jajima', [
    line(chicken, '600', 'G', '0.9'), // purchased 666.67 g × 0.85 = 566.6667
    line(oil, '30', 'ML'), // 30 ml × 1.20 = 36.00
    line(eggs, '4', 'PIECE'), // 4 × 18.00 = 72.00
  ]);

  it('normalizes kg, L and piece prices and applies edible yield', () => {
    const batch = batchCost(model);
    expect(batch.issues).toEqual([]);
    expect(batch.lines.map((l) => dec(l.cost!).toDecimalPlaces(4).toString())).toEqual([
      '566.6667',
      '36',
      '72',
    ]);
    expect(batch.foodCost!.toDecimalPlaces(4).toString()).toBe('674.6667');
  });

  it('divides by servings, scales by portion tier and adds that tier’s packaging', () => {
    const batch = batchCost(model);
    const issues: TIssue[] = [];
    const standard = portionCost(batch, model, portion('STANDARD', '1', '25.50'), issues);
    const large = portionCost(batch, model, portion('LARGE', '1.5', '31.00'), issues);
    // 674.6667 / 4 = 168.6667 + 25.50 = 194.1667 → 194.17
    expect(standard.materialCost!.toFixed(2)).toBe('194.17');
    // 168.6667 × 1.5 = 253.00 + 31.00 = 284.00
    expect(large.materialCost!.toFixed(2)).toBe('284.00');
    expect(issues).toEqual([]);
  });

  it('prefers the preferred offer, otherwise the lowest unit cost', () => {
    const cheap = offer('800.00', '1', 'KG');
    const preferred = offer('900.00', '1', 'KG', { isPreferred: true });
    expect(chooseOffer(ingredient('A', 'G', { offers: [cheap, preferred] }))!.offer).toBe(
      preferred,
    );
    const bulk = offer('3900.00', '5', 'KG'); // 0.78 / g beats 0.80 / g
    expect(chooseOffer(ingredient('B', 'G', { offers: [cheap, bulk] }))!.offer).toBe(bulk);
  });

  it('compares offers per edible gram and uses the chosen supplier’s yield (ADR 023)', () => {
    // 800 RSD/kg with 70 % usable = 1.1429 / edible g; 900 RSD/kg with 90 % = 1.0000.
    const trimmed = offer('800.00', '1', 'KG', { edibleYield: dec('0.7') });
    const clean = offer('900.00', '1', 'KG', { edibleYield: dec('0.9') });
    const breast = ingredient('Pileći file', 'G', { offers: [trimmed, clean] });
    const chosen = chooseOffer(breast)!;
    expect(chosen.offer).toBe(clean);
    expect(chosen.edibleUnitCost.toFixed(4)).toBe('1.0000');
    // 450 g edible ÷ 0.9 = 500 g purchased × 0.90 = 450.00; a line override still wins.
    const batch = batchCost(recipe('Piletina', [line(breast, '450', 'G')]));
    expect(dec(batch.lines[0]!.cost!).toFixed(2)).toBe('450.00');
    expect(batch.lines[0]!.edibleYield).toBe('0.9');
    const override = batchCost(recipe('Piletina', [line(breast, '450', 'G', '0.75')]));
    expect(dec(override.lines[0]!.cost!).toFixed(2)).toBe('540.00');
  });

  it('costs nested sub-recipes per finished gram (cooking yield included)', () => {
    const yogurt = ingredient('Jogurt', 'G', { offers: [offer('300.00', '1', 'KG')] });
    const sauce = recipe('Sos', [line(yogurt, '1000', 'G')], { yieldFactor: dec('0.8') });
    // sauce: 300 RSD for 800 g finished → 0.375 / g; 100 g → 37.50
    const bowl = recipe('Činija', [subLine(sauce, '100')]);
    const batch = batchCost(bowl);
    expect(batch.foodCost!.toString()).toBe('37.5');
  });

  it('reports missing prices and conversions instead of costing them as zero', () => {
    const unpriced = ingredient('Bez cene', 'G');
    const volumeOnly = ingredient('Sirće', 'ML', { offers: [offer('100.00', '1', 'L')] });
    const batch = batchCost(recipe('X', [line(unpriced, '10', 'G'), line(volumeOnly, '10', 'G')]));
    expect(batch.foodCost).toBeNull();
    expect(batch.issues.map((i) => i.code)).toEqual(['NO_PRICE', 'UNIT_CONVERSION']);
  });

  it('flags missing packaging prices and rounds money half-up only at the end', () => {
    const batch = batchCost(recipe('Y', [line(chicken, '1', 'G')])); // 0.85 / 4 = 0.2125
    const issues: TIssue[] = [];
    const missing = portionCost(
      batch,
      recipe('Y', []),
      {
        ...portion('STANDARD', '1', '0'),
        packaging: [
          {
            skuId: 's',
            code: 'S',
            name: 'Kesa',
            quantity: dec(1),
            priceId: null,
            unitAmount: null,
          },
        ],
      },
      issues,
    );
    expect(missing.materialCost).toBeNull();
    expect(issues[0]?.code).toBe('NO_PACKAGING_PRICE');
    const ok = portionCost(
      batch,
      recipe('Y', [], { plannedServingCount: 4 }),
      portion('STANDARD', '1', '0.0025'),
      [],
    );
    // 0.2125 + 0.0025 = 0.215 → 0.22 (half-up)
    expect(ok.materialCost!.toFixed(2)).toBe('0.22');
  });
});
