import { describe, expect, it } from 'vitest';
import { dec } from '../../catalog/calc/decimal.js';
import { ingredient, line, recipe, subLine } from '../../catalog/calc/fixtures.js';
import { ceil4, portionRequirements } from './requirements.js';

describe('ingredient requirements', () => {
  const chicken = ingredient('Piletina', 'G');
  const oil = ingredient('Ulje', 'ML');
  const eggs = ingredient('Jaja', 'PIECE', { pieceWeightG: dec(60) });

  it('scales a batch to portions and applies edible yield once (spec §12.2 example)', () => {
    // 180 g edible chicken per portion, 0.9 yield → 40 portions need 8 000 g purchased.
    const model = recipe('Piletina', [line(chicken, '720', 'G', '0.9')], {
      plannedServingCount: 4,
    });
    const req = portionRequirements(model, 40);
    expect(req.items.get(chicken.id)!.quantity.toFixed(4)).toBe('8000.0000');
  });

  it('normalises kg/L and keeps pieces, and honours the portion multiplier', () => {
    const model = recipe(
      'Mix',
      [line(chicken, '1', 'KG'), line(oil, '0.2', 'L'), line(eggs, '4', 'PIECE')],
      {
        plannedServingCount: 4,
      },
    );
    const large = portionRequirements(model, 2, dec('1.5')); // 3 standard servings = 0.75 batch
    expect(large.items.get(chicken.id)!.quantity.toFixed(2)).toBe('750.00');
    expect(large.items.get(oil.id)!.quantity.toFixed(2)).toBe('150.00');
    expect(large.items.get(eggs.id)!.quantity.toFixed(2)).toBe('3.00');
  });

  it('expands nested sub-recipes by finished weight and merges shared ingredients', () => {
    const yogurt = ingredient('Jogurt', 'G');
    // Sauce: 900 g yogurt + 100 g oil-as-grams… use chicken to test merging; finished 1 000 g.
    const sauce = recipe('Sos', [line(yogurt, '900', 'G'), line(chicken, '100', 'G')], {
      plannedServingCount: 10,
    });
    const bowl = recipe('Činija', [line(chicken, '400', 'G'), subLine(sauce, '200')], {
      plannedServingCount: 4,
    });
    const req = portionRequirements(bowl, 8); // 2 batches → 400 g sauce = 0.4 sauce batch
    expect(req.items.get(chicken.id)!.quantity.toFixed(2)).toBe('840.00'); // 800 + 40
    expect(req.items.get(yogurt.id)!.quantity.toFixed(2)).toBe('360.00');
    expect(req.issues).toEqual([]);
  });

  it('reports what cannot be converted instead of guessing', () => {
    const flour = ingredient('Brašno', 'G');
    const model = recipe('X', [line(flour, '100', 'ML')]);
    expect(portionRequirements(model, 4).issues).toEqual([
      { code: 'UNIT_CONVERSION', ingredient: 'Brašno' },
    ]);
  });

  it('rounds stock quantities up, never down', () => {
    expect(ceil4(dec('1.00001')).toFixed(4)).toBe('1.0001');
  });
});
