import { describe, expect, it } from 'vitest';
import { recipeAllergens } from './allergens.js';
import { dec } from './decimal.js';
import { ingredient, line, recipe, subLine } from './fixtures.js';
import { batchNutrition, portionNutrition, roundNutrient } from './nutrition.js';

const per100g = (kcal: string, protein: string) => ({
  basis: 'PER_100G' as const,
  isEstimate: true,
  source: 'test',
  values: { ENERGY_KCAL: dec(kcal), PROTEIN: dec(protein) },
});

describe('nutrition', () => {
  it('sums edible amounts by basis and scales to a portion', () => {
    const rice = ingredient('Pirinač', 'G', { nutrition: per100g('130', '2.7') });
    const egg = ingredient('Jaje', 'PIECE', {
      pieceWeightG: dec(60),
      nutrition: {
        basis: 'PER_PIECE',
        isEstimate: false,
        source: 'lab',
        values: { ENERGY_KCAL: dec(78), PROTEIN: dec(6.3) },
      },
    });
    const model = recipe('Pirinač sa jajima', [line(rice, '400', 'G'), line(egg, '4', 'PIECE')], {
      yieldFactor: dec('0.9'),
    });
    const batch = batchNutrition(model);
    // rice 4 × 130 = 520 kcal, egg 4 × 78 = 312 → 832 kcal; protein 10.8 + 25.2 = 36
    expect(batch.totals.ENERGY_KCAL!.toString()).toBe('832');
    expect(batch.totals.PROTEIN!.toString()).toBe('36');
    expect(batch.isComplete).toBe(true);
    expect(batch.isEstimate).toBe(true);
    // finished weight: (400 + 240) × 0.9 = 576 g
    expect(batch.finishedWeightGrams!.toString()).toBe('576');
    const large = portionNutrition(batch, 4, dec('1.5'));
    expect(roundNutrient(large.ENERGY_KCAL!, 0)).toBe('312');
  });

  it('marks results incomplete when data or a conversion is missing', () => {
    const noData = ingredient('Začin', 'G');
    const oil = ingredient('Ulje', 'ML', { nutrition: per100g('884', '0') }); // basis g, unit ml
    const batch = batchNutrition(recipe('Z', [line(noData, '5', 'G'), line(oil, '10', 'ML')]));
    expect(batch.isComplete).toBe(false);
    expect(batch.issues.map((i) => i.code)).toEqual(['NO_NUTRITION', 'NUTRITION_BASIS']);
  });
});

describe('allergen propagation', () => {
  it('collects allergens from sub-recipes and garnishes; CONTAINS beats MAY_CONTAIN', () => {
    const yogurt = ingredient('Jogurt', 'G', {
      allergens: [{ code: 'MILK', relation: 'CONTAINS' }],
    });
    const mustard = ingredient('Senf', 'G', {
      allergens: [
        { code: 'MUSTARD', relation: 'CONTAINS' },
        { code: 'SESAME', relation: 'MAY_CONTAIN' },
      ],
    });
    const seeds = ingredient('Susam (posip)', 'G', {
      allergens: [{ code: 'SESAME', relation: 'CONTAINS' }],
    });
    const oats = ingredient('Ovas', 'G', {
      allergens: [{ code: 'GLUTEN', relation: 'CROSS_CONTACT_RISK' }],
    });
    const sauce = recipe('Sos', [line(yogurt, '100', 'G'), line(mustard, '10', 'G')]);
    const garnish = { ...line(seeds, '2', 'G'), isOptional: true };
    const result = recipeAllergens(
      recipe('Činija', [subLine(sauce, '50'), garnish, line(oats, '40', 'G')]),
    );
    expect(result.contains).toEqual(['MILK', 'MUSTARD', 'SESAME']);
    expect(result.mayContain).toEqual([]);
    expect(result.crossContact).toEqual(['GLUTEN']);
    expect(result.sources.SESAME).toEqual(['Senf', 'Susam (posip)']);
  });

  it('lists ingredients nobody reviewed, including inside sub-recipes', () => {
    const mayo = ingredient('Majonez', 'G', { allergensReviewed: false });
    const oil = ingredient('Ulje', 'ML');
    const sauce = recipe('Sos', [line(mayo, '100', 'G'), line(oil, '10', 'ML')]);
    const unknown = ingredient('Nova namirnica', 'G', { allergensReviewed: false });
    const result = recipeAllergens(
      recipe('Sendvič', [subLine(sauce, '30'), line(unknown, '50', 'G')]),
    );
    expect(result.unreviewed).toEqual(['Majonez', 'Nova namirnica']);
    // An unreviewed ingredient contributes no allergens: that is exactly why approval stops.
    expect(result.contains).toEqual([]);
  });
});
