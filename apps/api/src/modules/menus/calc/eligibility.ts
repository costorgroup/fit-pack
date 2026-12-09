/**
 * Meal eligibility (spec §7.2, §9.1, ADR 009). Pure functions: the same rules run at menu
 * display, quote/checkout and (later) planning, production and dispatch.
 *
 * - Customer allergens are hard constraints: any CONTAINS, MAY_CONTAIN or CROSS_CONTACT_RISK
 *   relation in the approved allergen snapshot blocks the meal. Nothing ranks below it.
 * - The kitchen's cross-contact matrix decides whether the profile can be served at all:
 *   NOT_CONTROLLED blocks, no record means manual review. Neither is ever auto-resolved.
 * - Excluded ingredients are preferences: the meal is hidden from choices, not "unsafe".
 */

export type TAllergenControl = 'ABSENT_FROM_SITE' | 'CONTROLLED' | 'NOT_CONTROLLED';
export type TAllergenDeclaration = 'NONE' | 'DECLARED' | 'NEEDS_FOLLOW_UP';

export type TProfileStatus = 'SAFE' | 'REQUIRES_MANUAL_REVIEW' | 'NOT_ELIGIBLE';

export type TProfileReason =
  | { code: 'DECLARATION_MISSING' }
  | { code: 'FOLLOW_UP_REQUESTED' }
  | { code: 'POLICY_NOT_ACCEPTED' }
  | { code: 'KITCHEN_NOT_CONTROLLED'; allergen: string }
  | { code: 'KITCHEN_CONTROL_UNKNOWN'; allergen: string };

export type TProfileSafety = { status: TProfileStatus; reasons: TProfileReason[] };

export type TCustomerSafetyProfile = {
  declaration: TAllergenDeclaration | null;
  allergenCodes: readonly string[];
  /** Customer confirmed the current allergen / cross-contact policy version. */
  policyAccepted: boolean;
  excludedIngredientIds: ReadonlySet<string>;
};

/** Whether a kitchen can serve this allergen profile at all. */
export const assessProfile = (
  profile: TCustomerSafetyProfile,
  kitchenControls: ReadonlyMap<string, TAllergenControl>,
): TProfileSafety => {
  const reasons: TProfileReason[] = [];
  let status: TProfileStatus = 'SAFE';
  const raise = (to: TProfileStatus) => {
    if (to === 'NOT_ELIGIBLE' || (to === 'REQUIRES_MANUAL_REVIEW' && status === 'SAFE'))
      status = to;
  };
  if (profile.declaration === null) {
    reasons.push({ code: 'DECLARATION_MISSING' });
    raise('REQUIRES_MANUAL_REVIEW');
  }
  if (profile.declaration === 'NEEDS_FOLLOW_UP') {
    reasons.push({ code: 'FOLLOW_UP_REQUESTED' });
    raise('REQUIRES_MANUAL_REVIEW');
  }
  if (profile.allergenCodes.length > 0 && !profile.policyAccepted) {
    reasons.push({ code: 'POLICY_NOT_ACCEPTED' });
    raise('REQUIRES_MANUAL_REVIEW');
  }
  for (const allergen of [...profile.allergenCodes].sort()) {
    const control = kitchenControls.get(allergen);
    if (control === 'NOT_CONTROLLED') {
      reasons.push({ code: 'KITCHEN_NOT_CONTROLLED', allergen });
      raise('NOT_ELIGIBLE');
    } else if (control === undefined) {
      reasons.push({ code: 'KITCHEN_CONTROL_UNKNOWN', allergen });
      raise('REQUIRES_MANUAL_REVIEW');
    }
  }
  return { status, reasons };
};

export type TRecipeSafetyInfo = {
  /** Approved allergen snapshot; null = missing (never treated as "no allergens"). */
  allergens: { contains: string[]; mayContain: string[]; crossContact: string[] } | null;
  /** Every ingredient in the recipe and its sub-recipes, including optional lines. */
  ingredients: ReadonlyMap<string, string>;
  /** Validated holding hours in this kitchen; null = not validated. */
  holdingHours: number | null;
};

export type TOptionStatus =
  | 'ELIGIBLE'
  | 'NOT_ELIGIBLE'
  | 'REQUIRES_MANUAL_REVIEW'
  | 'MODE_INCOMPATIBLE'
  | 'NOT_IN_PROGRAM'
  | 'EXCLUDED_PREFERENCE';

export type TOptionReason =
  | { code: 'CONTAINS_ALLERGEN'; allergen: string }
  | { code: 'MAY_CONTAIN_ALLERGEN'; allergen: string }
  | { code: 'CROSS_CONTACT_ALLERGEN'; allergen: string }
  | { code: 'ALLERGEN_DATA_MISSING' }
  | { code: 'PROFILE_NOT_ELIGIBLE' }
  | { code: 'PROFILE_REVIEW_REQUIRED' }
  | { code: 'HOLDING_NOT_VALIDATED' }
  | { code: 'HOLDING_TOO_SHORT'; requiredHours: number; validatedHours: number }
  | { code: 'NOT_IN_PROGRAM' }
  | { code: 'EXCLUDED_INGREDIENT'; ingredient: string };

export type TOptionEligibility = { status: TOptionStatus; reasons: TOptionReason[] };

const SEVERITY: Record<TOptionStatus, number> = {
  ELIGIBLE: 0,
  EXCLUDED_PREFERENCE: 1,
  NOT_IN_PROGRAM: 2,
  MODE_INCOMPATIBLE: 3,
  REQUIRES_MANUAL_REVIEW: 4,
  NOT_ELIGIBLE: 5,
};

/**
 * Diet programs never hide a meal (ADR 025): an option tagged with the customer's program is
 * only preferred as the default choice. Untagged options suit every program.
 */
export const inProgram = (programId: string | null, optionProgramIds: readonly string[]) =>
  !!programId && optionProgramIds.includes(programId);

/** True when a meal can be safely offered in a mode with this minimum holding time. */
export const holdingAllows = (holdingHours: number | null, minHoldingHours: number) =>
  holdingHours !== null && holdingHours >= minHoldingHours;

export const assessOption = (input: {
  profile: TCustomerSafetyProfile;
  profileSafety: TProfileSafety;
  recipe: TRecipeSafetyInfo;
  /** Minimum holding hours of the customer's delivery mode (null = mode not chosen yet). */
  modeMinHoldingHours: number | null;
}): TOptionEligibility => {
  const reasons: TOptionReason[] = [];
  let status: TOptionStatus = 'ELIGIBLE';
  const raise = (to: TOptionStatus) => {
    if (SEVERITY[to] > SEVERITY[status]) status = to;
  };

  const snapshot = input.recipe.allergens;
  if (!snapshot) {
    reasons.push({ code: 'ALLERGEN_DATA_MISSING' });
    raise('NOT_ELIGIBLE');
  } else {
    for (const allergen of [...input.profile.allergenCodes].sort()) {
      if (snapshot.contains.includes(allergen)) {
        reasons.push({ code: 'CONTAINS_ALLERGEN', allergen });
        raise('NOT_ELIGIBLE');
      } else if (snapshot.mayContain.includes(allergen)) {
        reasons.push({ code: 'MAY_CONTAIN_ALLERGEN', allergen });
        raise('NOT_ELIGIBLE');
      } else if (snapshot.crossContact.includes(allergen)) {
        reasons.push({ code: 'CROSS_CONTACT_ALLERGEN', allergen });
        raise('NOT_ELIGIBLE');
      }
    }
  }
  if (input.profileSafety.status === 'NOT_ELIGIBLE') {
    reasons.push({ code: 'PROFILE_NOT_ELIGIBLE' });
    raise('NOT_ELIGIBLE');
  } else if (input.profileSafety.status === 'REQUIRES_MANUAL_REVIEW') {
    reasons.push({ code: 'PROFILE_REVIEW_REQUIRED' });
    raise('REQUIRES_MANUAL_REVIEW');
  }

  if (input.recipe.holdingHours === null) {
    reasons.push({ code: 'HOLDING_NOT_VALIDATED' });
    raise('MODE_INCOMPATIBLE');
  } else if (
    input.modeMinHoldingHours !== null &&
    input.recipe.holdingHours < input.modeMinHoldingHours
  ) {
    reasons.push({
      code: 'HOLDING_TOO_SHORT',
      requiredHours: input.modeMinHoldingHours,
      validatedHours: input.recipe.holdingHours,
    });
    raise('MODE_INCOMPATIBLE');
  }

  const excluded = [...input.recipe.ingredients.entries()]
    .filter(([id]) => input.profile.excludedIngredientIds.has(id))
    .map(([, name]) => name)
    .sort();
  for (const ingredient of excluded) {
    reasons.push({ code: 'EXCLUDED_INGREDIENT', ingredient });
    raise('EXCLUDED_PREFERENCE');
  }
  return { status, reasons };
};
