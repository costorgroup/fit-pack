import type { TApiErrorCode } from '../../../common/exceptions/error-codes.js';
import type { TOptionStatus } from '../../menus/calc/eligibility.js';

/**
 * Meal selection rules (spec §10.1, ADR 010, ADR 025). Defaults only ever pick a meal that is
 * ELIGIBLE for the customer's profile and delivery mode, in their portion size and without a
 * paid supplement — an option tagged with the customer's program first, then by priority (a
 * strict program accepts only its own), a dish not yet served that day before a repeated one; if none exists the slot needs action. Nothing is guessed.
 */
export type TCandidate = {
  optionId: string;
  /** Every recipe of the option (combined meals have several, ADR 025). */
  recipeVersionIds: string[];
  /** Tagged with the customer's diet program: preferred as the default. */
  inProgram: boolean;
  /** Listed under this very slot, not under the day's other snack (ADR 041). */
  own?: boolean;
  /** The day's other snack is already this dish. */
  taken?: boolean;
  defaultPriority: number;
  portionTiers: readonly string[];
  priceSupplement: string;
  status: TOptionStatus;
};

export type TSlotDecision =
  | { status: 'PENDING_MENU'; reason: string }
  | { status: 'SELECTED'; optionId: string; recipeVersionIds: string[] }
  | { status: 'ACTION_REQUIRED'; reason: string };

export const NO_SAFE_OPTION =
  'Nijedan obrok za ovaj dan ne odgovara vašem profilu. Izaberite drugi ili kontaktirajte podršku — ne menjamo ga automatski.';

export const NO_PROGRAM_OPTION =
  'U meniju za ovaj dan nema obroka iz vašeg programa ishrane. Izaberite drugi obrok — ne biramo ga umesto vas.';

const free = (amount: string) => /^0+(\.0+)?$/.test(amount);

export const decideDefault = (input: {
  menuPublished: boolean;
  candidates: readonly TCandidate[];
  tier: string;
  /** Vegan, keto …: a meal outside the program is never sent by default (ADR 038). */
  strictProgram?: boolean;
}): TSlotDecision => {
  if (!input.menuPublished) {
    return { status: 'PENDING_MENU', reason: 'Meni za ovaj dan još nije objavljen.' };
  }
  const suitable = input.candidates
    .filter((c) => c.status === 'ELIGIBLE' && c.portionTiers.includes(input.tier))
    .filter((c) => free(c.priceSupplement));
  const best = suitable
    .filter((c) => c.inProgram || !input.strictProgram)
    .sort(
      (a, b) =>
        Number(a.taken ?? false) - Number(b.taken ?? false) ||
        Number(b.inProgram) - Number(a.inProgram) ||
        Number(b.own ?? true) - Number(a.own ?? true) ||
        a.defaultPriority - b.defaultPriority ||
        a.optionId.localeCompare(b.optionId),
    )[0];
  return best
    ? { status: 'SELECTED', optionId: best.optionId, recipeVersionIds: best.recipeVersionIds }
    : {
        status: 'ACTION_REQUIRED',
        reason:
          input.candidates.length === 0
            ? 'Za ovaj obrok nema ponude tog dana.'
            : suitable.length > 0
              ? NO_PROGRAM_OPTION
              : NO_SAFE_OPTION,
      };
};

/** Why a customer may not pick an option (null = allowed). Preferences never block a choice. */
export const selectionRefusal = (
  candidate: TCandidate,
  tier: string,
): { code: TApiErrorCode; message: string } | null => {
  if (candidate.status === 'NOT_ELIGIBLE' || candidate.status === 'REQUIRES_MANUAL_REVIEW') {
    return {
      code: 'ALLERGEN_RESTRICTION',
      message: 'Ovaj obrok nije bezbedan za vaš profil alergena.',
    };
  }
  if (candidate.status === 'MODE_INCOMPATIBLE') {
    return {
      code: 'UNSAFE_DELIVERY_HORIZON',
      message: 'Ovaj obrok nije odobren za vaš način dostave.',
    };
  }
  if (candidate.taken) {
    return {
      code: 'VALIDATION_FAILED',
      message: 'To jelo je već izabrano kao druga užina. Izaberite dve različite.',
    };
  }
  if (!candidate.portionTiers.includes(tier)) {
    return { code: 'VALIDATION_FAILED', message: 'Obrok nije dostupan u vašoj veličini porcije.' };
  }
  if (!free(candidate.priceSupplement)) {
    return {
      code: 'VALIDATION_FAILED',
      message: 'Obroci sa doplatom biće dostupni uz plaćanje razlike (uskoro).',
    };
  }
  return null;
};
