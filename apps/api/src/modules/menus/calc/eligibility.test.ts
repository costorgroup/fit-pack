import { describe, expect, it } from 'vitest';
import {
  assessOption,
  inProgram,
  assessProfile,
  holdingAllows,
  type TAllergenControl,
  type TCustomerSafetyProfile,
  type TRecipeSafetyInfo,
} from './eligibility.js';

const profile = (over: Partial<TCustomerSafetyProfile> = {}): TCustomerSafetyProfile => ({
  declaration: 'DECLARED',
  allergenCodes: ['MILK'],
  policyAccepted: true,
  excludedIngredientIds: new Set(),
  ...over,
});
const kitchen = (entries: [string, TAllergenControl][]) => new Map(entries);
const recipe = (over: Partial<TRecipeSafetyInfo> = {}): TRecipeSafetyInfo => ({
  allergens: { contains: [], mayContain: [], crossContact: [] },
  ingredients: new Map([
    ['chicken', 'Pileći file'],
    ['onion', 'Crni luk'],
  ]),
  holdingHours: 48,
  ...over,
});
const safe = { status: 'SAFE' as const, reasons: [] };

describe('profile safety against the kitchen matrix', () => {
  it('is safe when every declared allergen is controlled or absent', () => {
    expect(assessProfile(profile(), kitchen([['MILK', 'CONTROLLED']])).status).toBe('SAFE');
    expect(
      assessProfile(profile({ declaration: 'NONE', allergenCodes: [] }), kitchen([])).status,
    ).toBe('SAFE');
  });

  it('blocks allergens the kitchen handles without validated controls', () => {
    const r = assessProfile(profile(), kitchen([['MILK', 'NOT_CONTROLLED']]));
    expect(r).toEqual({
      status: 'NOT_ELIGIBLE',
      reasons: [{ code: 'KITCHEN_NOT_CONTROLLED', allergen: 'MILK' }],
    });
  });

  it('requires manual review for unknown controls, follow-up requests and missing answers', () => {
    expect(assessProfile(profile(), kitchen([])).status).toBe('REQUIRES_MANUAL_REVIEW');
    expect(
      assessProfile(profile({ declaration: 'NEEDS_FOLLOW_UP', allergenCodes: [] }), kitchen([]))
        .status,
    ).toBe('REQUIRES_MANUAL_REVIEW');
    expect(
      assessProfile(profile({ declaration: null, allergenCodes: [] }), kitchen([])).reasons,
    ).toEqual([{ code: 'DECLARATION_MISSING' }]);
    expect(
      assessProfile(profile({ policyAccepted: false }), kitchen([['MILK', 'CONTROLLED']])).status,
    ).toBe('REQUIRES_MANUAL_REVIEW');
  });

  it('never lets a review outrank a block', () => {
    const r = assessProfile(
      profile({ allergenCodes: ['MILK', 'NUTS'] }),
      kitchen([['NUTS', 'NOT_CONTROLLED']]),
    );
    expect(r.status).toBe('NOT_ELIGIBLE');
    expect(r.reasons.map((x) => x.code)).toEqual([
      'KITCHEN_CONTROL_UNKNOWN',
      'KITCHEN_NOT_CONTROLLED',
    ]);
  });
});

describe('option eligibility', () => {
  const base = {
    profile: profile(),
    profileSafety: safe,
    modeMinHoldingHours: 24,
  };

  it('blocks contains, may-contain and cross-contact relations alike', () => {
    for (const [key, code] of [
      ['contains', 'CONTAINS_ALLERGEN'],
      ['mayContain', 'MAY_CONTAIN_ALLERGEN'],
      ['crossContact', 'CROSS_CONTACT_ALLERGEN'],
    ] as const) {
      const allergens = { contains: [], mayContain: [], crossContact: [], [key]: ['MILK'] };
      const r = assessOption({ ...base, recipe: recipe({ allergens }) });
      expect(r).toEqual({ status: 'NOT_ELIGIBLE', reasons: [{ code, allergen: 'MILK' }] });
    }
  });

  it('treats a missing allergen snapshot as unsafe, never as allergen-free', () => {
    expect(assessOption({ ...base, recipe: recipe({ allergens: null }) }).status).toBe(
      'NOT_ELIGIBLE',
    );
  });

  it('propagates the kitchen-level profile decision to every meal', () => {
    expect(
      assessOption({
        ...base,
        recipe: recipe(),
        profileSafety: { status: 'REQUIRES_MANUAL_REVIEW', reasons: [] },
      }).status,
    ).toBe('REQUIRES_MANUAL_REVIEW');
  });

  it('checks the validated holding time against the delivery mode', () => {
    expect(
      assessOption({ ...base, recipe: recipe({ holdingHours: 30 }), modeMinHoldingHours: 54 }),
    ).toEqual({
      status: 'MODE_INCOMPATIBLE',
      reasons: [{ code: 'HOLDING_TOO_SHORT', requiredHours: 54, validatedHours: 30 }],
    });
    expect(
      assessOption({ ...base, recipe: recipe({ holdingHours: null }), modeMinHoldingHours: null })
        .status,
    ).toBe('MODE_INCOMPATIBLE');
    expect(holdingAllows(54, 54)).toBe(true);
    expect(holdingAllows(null, 1)).toBe(false);
  });

  it('marks excluded ingredients (incl. sub-recipes) as a preference, below safety', () => {
    const r = assessOption({
      ...base,
      profile: profile({ excludedIngredientIds: new Set(['onion']) }),
      recipe: recipe(),
    });
    expect(r).toEqual({
      status: 'EXCLUDED_PREFERENCE',
      reasons: [{ code: 'EXCLUDED_INGREDIENT', ingredient: 'Crni luk' }],
    });
    const both = assessOption({
      ...base,
      profile: profile({ excludedIngredientIds: new Set(['onion']) }),
      recipe: recipe({ allergens: { contains: ['MILK'], mayContain: [], crossContact: [] } }),
    });
    expect(both.status).toBe('NOT_ELIGIBLE');
  });

  it('never hides a meal for its program; a matching tag only marks the preferred default', () => {
    expect(assessOption({ ...base, recipe: recipe() }).status).toBe('ELIGIBLE');
    expect(inProgram('veg', ['veg', 'bal'])).toBe(true);
    expect(inProgram('veg', ['bal'])).toBe(false);
    expect(inProgram(null, ['veg'])).toBe(false);
    expect(inProgram('veg', [])).toBe(false);
  });
});
