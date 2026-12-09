import { type TDec } from './decimal.js';

export type TMeasureUnit = 'G' | 'KG' | 'ML' | 'L' | 'PIECE';
export type TCanonicalUnit = 'G' | 'ML' | 'PIECE';
type TDimension = 'MASS' | 'VOLUME' | 'COUNT';

/** Ingredient-specific conversion data. Factors are only present when actually measured. */
export type TUnitProfile = {
  canonicalUnit: TCanonicalUnit;
  densityGPerMl: TDec | null;
  pieceWeightG: TDec | null;
};

export class UnitConversionError extends Error {
  constructor(
    readonly from: TMeasureUnit,
    readonly to: TCanonicalUnit,
    readonly missing: 'densityGPerMl' | 'pieceWeightG',
  ) {
    super(`Cannot convert ${from} to ${to} without a measured ${missing}.`);
    this.name = 'UnitConversionError';
  }
}

const DIMENSION: Record<TMeasureUnit, TDimension> = {
  G: 'MASS',
  KG: 'MASS',
  ML: 'VOLUME',
  L: 'VOLUME',
  PIECE: 'COUNT',
};
const BASE: Record<TDimension, TCanonicalUnit> = { MASS: 'G', VOLUME: 'ML', COUNT: 'PIECE' };
const TO_BASE: Record<TMeasureUnit, number> = { G: 1, KG: 1000, ML: 1, L: 1000, PIECE: 1 };

export const dimensionOf = (unit: TMeasureUnit): TDimension => DIMENSION[unit];

/** Same-dimension normalization only: KG→G, L→ML (exact). */
export const toBaseUnit = (quantity: TDec, unit: TMeasureUnit) => ({
  quantity: quantity.times(TO_BASE[unit]),
  unit: BASE[DIMENSION[unit]],
});

const requireFactor = (
  value: TDec | null,
  from: TMeasureUnit,
  to: TCanonicalUnit,
  missing: 'densityGPerMl' | 'pieceWeightG',
): TDec => {
  if (!value || value.lte(0)) throw new UnitConversionError(from, to, missing);
  return value;
};

/**
 * Converts a quantity to `target` for one ingredient. Within a dimension this is exact;
 * across dimensions it needs the ingredient's measured density or piece weight and throws
 * `UnitConversionError` otherwise — grams are never turned into millilitres by assumption.
 */
export const convertQuantity = (
  quantity: TDec,
  unit: TMeasureUnit,
  target: TCanonicalUnit,
  profile: Pick<TUnitProfile, 'densityGPerMl' | 'pieceWeightG'>,
): TDec => {
  const base = toBaseUnit(quantity, unit);
  if (base.unit === target) return base.quantity;

  // Express in grams first (the hub), then leave grams toward the target.
  let grams: TDec;
  if (base.unit === 'G') grams = base.quantity;
  else if (base.unit === 'ML')
    grams = base.quantity.times(
      requireFactor(profile.densityGPerMl, unit, target, 'densityGPerMl'),
    );
  else
    grams = base.quantity.times(requireFactor(profile.pieceWeightG, unit, target, 'pieceWeightG'));

  if (target === 'G') return grams;
  if (target === 'ML')
    return grams.div(requireFactor(profile.densityGPerMl, unit, target, 'densityGPerMl'));
  return grams.div(requireFactor(profile.pieceWeightG, unit, target, 'pieceWeightG'));
};

export const toCanonical = (quantity: TDec, unit: TMeasureUnit, profile: TUnitProfile): TDec =>
  convertQuantity(quantity, unit, profile.canonicalUnit, profile);
