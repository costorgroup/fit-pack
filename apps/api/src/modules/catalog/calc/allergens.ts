import type { TAllergenLink, TRecipeModel } from './model.js';

const STRENGTH = { CROSS_CONTACT_RISK: 1, MAY_CONTAIN: 2, CONTAINS: 3 } as const;
type TRelation = keyof typeof STRENGTH;

export type TAllergenSummary = {
  contains: string[];
  mayContain: string[];
  crossContact: string[];
  /** Allergen code → ingredient names that introduce it (for review screens). */
  sources: Record<string, string[]>;
  /** Ingredients (incl. sub-recipes) whose allergens nobody reviewed: approval is refused. */
  unreviewed: string[];
};

/**
 * Union of allergens over every line, nested sub-recipe and optional garnish. The strongest
 * relation wins (CONTAINS > MAY_CONTAIN > CROSS_CONTACT_RISK). Safety data is never dropped
 * because a line is optional.
 */
export const recipeAllergens = (model: TRecipeModel): TAllergenSummary => {
  const strongest = new Map<string, TRelation>();
  const sources = new Map<string, Set<string>>();
  const unreviewed = new Set<string>();

  const visit = (recipe: TRecipeModel, seen: Set<string>) => {
    if (seen.has(recipe.versionId)) return; // cycles are rejected on save; never loop here
    seen.add(recipe.versionId);
    for (const line of recipe.lines) {
      if (line.kind === 'subRecipe') {
        visit(line.recipe, seen);
        continue;
      }
      if (!line.ingredient.allergensReviewed) unreviewed.add(line.ingredient.name);
      for (const link of line.ingredient.allergens as TAllergenLink[]) {
        const current = strongest.get(link.code);
        if (!current || STRENGTH[link.relation] > STRENGTH[current]) {
          strongest.set(link.code, link.relation);
        }
        if (!sources.has(link.code)) sources.set(link.code, new Set());
        sources.get(link.code)!.add(line.ingredient.name);
      }
    }
    seen.delete(recipe.versionId);
  };
  visit(model, new Set());

  const pick = (relation: TRelation) =>
    [...strongest.entries()]
      .filter(([, r]) => r === relation)
      .map(([code]) => code)
      .sort();
  return {
    contains: pick('CONTAINS'),
    mayContain: pick('MAY_CONTAIN'),
    crossContact: pick('CROSS_CONTACT_RISK'),
    sources: Object.fromEntries([...sources.entries()].map(([k, v]) => [k, [...v].sort()])),
    unreviewed: [...unreviewed].sort(),
  };
};
