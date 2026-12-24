import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CALORIE_TIERS, calorieMultiplier } from '../../src/modules/catalog/calc/calorie-levels.js';
import { INGREDIENTS, type TMenuIngredient } from './ingredients.js';
import { holdingHours, ROTATION, ROTATION_DAYS } from './plan.js';
import { macros, PROGRAM_CODES, programsOf } from './programs.js';
import { RECIPES } from './recipes.js';

const bySlug = new Map(RECIPES.map((r) => [r.slug, r]));
const kinds = (slug: string) =>
  bySlug.get(slug)!.lines.map(([key]) => (INGREDIENTS[key] as TMenuIngredient).kind);
const slots = ROTATION.flatMap((day, index) =>
  Object.entries(day).map(([slot, slugs]) => ({ day: index + 1, slot, slugs })),
);

describe('the real menu', () => {
  it('offers every diet at least two meals to choose from, every slot of every day', () => {
    expect(ROTATION).toHaveLength(ROTATION_DAYS);
    for (const { day, slot, slugs } of slots)
      for (const program of PROGRAM_CODES) {
        const options = slugs.filter((s) => programsOf(bySlug.get(s)!).includes(program));
        expect(options.length, `${program} day ${day} ${slot}`).toBeGreaterThanOrEqual(2);
      }
  });

  it('leaves every diet a meal that may be delivered two days ahead', () => {
    for (const { day, slot, slugs } of slots)
      for (const program of PROGRAM_CODES)
        expect(
          slugs.some((s) => {
            const r = bySlug.get(s)!;
            return programsOf(r).includes(program) && holdingHours(r) >= 54;
          }),
          `${program} day ${day} ${slot}`,
        ).toBe(true);
  });

  it('lets the mixed diet choose between fish and meat at lunch and dinner', () => {
    for (const { day, slot, slugs } of slots.filter((s) => /LUNCH|DINNER/.test(s.slot))) {
      const mixed = slugs.filter((s) => programsOf(bySlug.get(s)!).includes('BALANCED'));
      expect(
        mixed.some((s) => kinds(s).includes('fish')),
        `fish day ${day} ${slot}`,
      ).toBe(true);
      expect(
        mixed.some((s) => kinds(s).includes('meat')),
        `meat day ${day} ${slot}`,
      ).toBe(true);
    }
  });

  it('never puts animal products in vegan meals or meat and fish in vegetarian ones', () => {
    for (const r of RECIPES) {
      const programs = programsOf(r);
      if (programs.includes('VEGAN')) expect(new Set(kinds(r.slug))).toEqual(new Set(['plant']));
      if (programs.includes('VEGETARIAN'))
        expect(
          kinds(r.slug).some((k) => k === 'meat' || k === 'fish'),
          r.slug,
        ).toBe(false);
      if (programs.includes('FISH')) expect(kinds(r.slug), r.slug).not.toContain('meat');
      expect(programs.length, r.slug).toBeGreaterThan(0);
    }
  });

  it('scales every meal of one kind to the same calories in a package', () => {
    for (const tier of CALORIE_TIERS)
      for (const meal of ['BREAKFAST', 'SNACK', 'LUNCH', 'DINNER'] as const) {
        const kcal = RECIPES.filter((r) => r.meal === meal).map(
          (r) => macros(r).kcal * calorieMultiplier(tier, meal, macros(r).kcal)!,
        );
        expect(Math.max(...kcal) / Math.min(...kcal), `${tier} ${meal}`).toBeLessThan(1.03);
      }
  });

  it('has a picture for every meal, with its author unless it is our placeholder', () => {
    const photos = JSON.parse(readFileSync(resolve(import.meta.dirname, 'photos.json'), 'utf8'));
    for (const { slug } of RECIPES) {
      if (photos[slug]?.file !== 'bez-fotografije.jpg')
        expect(photos[slug]?.credit, slug).toBeTruthy();
      expect(
        existsSync(resolve(import.meta.dirname, '../../assets/meals', photos[slug].file)),
        slug,
      ).toBe(true);
    }
  });
});
