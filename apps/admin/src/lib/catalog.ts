import { ApiError } from '@fitpack/api-client';
import { t } from '@fitpack/i18n';

/** Labels and formatting shared by catalog screens (values arrive as decimal strings). */

export const UNIT_LABELS = { G: 'g', KG: 'kg', ML: 'ml', L: 'l', PIECE: 'kom' } as const;
export type TUnit = keyof typeof UNIT_LABELS;
export const CANONICAL_LABELS = { G: 'gram (g)', ML: 'mililitar (ml)', PIECE: 'komad' } as const;

export const RELATION_LABELS = {
  CONTAINS: 'Sadrži',
  MAY_CONTAIN: 'Može sadržati',
  CROSS_CONTACT_RISK: 'Rizik unakrsnog kontakta',
} as const;

export const MEAL_LABELS = {
  BREAKFAST: 'Doručak',
  LUNCH: 'Ručak',
  DINNER: 'Večera',
  SNACK: 'Užina',
  COMPONENT: 'Pod-recept',
} as const;

export const STATUS_LABELS = {
  DRAFT: 'Nacrt',
  IN_REVIEW: 'Na pregledu',
  APPROVED: 'Odobren',
  RETIRED: 'Povučen',
} as const;
export const STATUS_TONES = {
  DRAFT: 'neutral',
  IN_REVIEW: 'warning',
  APPROVED: 'success',
  RETIRED: 'neutral',
} as const;

export const TIER_LABELS = { STANDARD: 'Standardna', LARGE: 'Velika' } as const;
export const BASIS_LABELS = {
  PER_100G: 'na 100 g',
  PER_100ML: 'na 100 ml',
  PER_PIECE: 'po komadu',
} as const;

export const ISSUE_LABELS: Record<string, string> = {
  NO_PRICE: 'nema važeću cenu dobavljača',
  UNIT_CONVERSION: 'jedinica se ne može pretvoriti (nedostaje izmerena gustina ili težina komada)',
  NO_NUTRITION: 'nema nutritivne podatke',
  NUTRITION_BASIS: 'nutritivna osnova ne odgovara jedinici',
  NO_PACKAGING_PRICE: 'ambalaža nema važeću cenu',
  NO_PACKAGING: 'porcija nema ambalažu',
  SUB_RECIPE_WEIGHT_UNKNOWN: 'nepoznata gotova težina pod-recepta',
};

export const APPROVAL_PROBLEM_LABELS: Record<string, string> = {
  NOT_IN_REVIEW: 'Verzija nije na pregledu.',
  CHECKLIST_INCOMPLETE: 'Potvrdite sve stavke kontrolne liste.',
  NO_INGREDIENTS: 'Recept nema namirnice.',
  NO_PORTIONS: 'Recept nema porcije.',
  NO_STANDARD_PORTION: 'Nedostaje standardna porcija.',
  COST_INCOMPLETE: 'Trošak nije potpun (cene ili ambalaža).',
  ALLERGENS_UNREVIEWED:
    'Neke namirnice nemaju proverene alergene; otvorite ih u Namirnicama i sačuvajte alergene.',
};

const rsd = new Intl.NumberFormat('sr-RS', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const qty = new Intl.NumberFormat('sr-RS', { maximumFractionDigits: 4 });

export const formatRsd = (value: string | null | undefined) =>
  value === null || value === undefined ? '—' : `${rsd.format(Number(value))} RSD`;

export const formatQty = (value: string | null | undefined, unit?: string | null) =>
  value === null || value === undefined
    ? '—'
    : `${qty.format(Number(value))}${unit ? ` ${UNIT_LABELS[unit as TUnit] ?? unit}` : ''}`;

/** Unit cost per canonical unit, shown per kg / l / kom where that reads better. */
export const formatUnitCost = (perUnit: string | null | undefined, canonical: string) => {
  if (!perUnit) return '—';
  const n = Number(perUnit);
  if (canonical === 'G') return `${rsd.format(n * 1000)} RSD/kg`;
  if (canonical === 'ML') return `${rsd.format(n * 1000)} RSD/l`;
  return `${rsd.format(n)} RSD/kom`;
};

export const formatDate = (iso: string | null | undefined) =>
  iso
    ? new Date(iso).toLocaleDateString('sr-Latn-RS', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : '—';

export const errorMessage = (error: unknown) =>
  error instanceof ApiError ? error.message : t('common.errorGeneric');

/** All field errors of an ApiError flattened into display lines. */
export const errorLines = (error: unknown): string[] =>
  error instanceof ApiError ? Object.values(error.fieldErrors).flat().filter(Boolean) : [];

/** Decimal string for an input, without trailing zeros after the point ("200.0000" → "200"). */
export const plainDecimal = (value: string | number | null | undefined) => {
  if (value === null || value === undefined) return '';
  const v = String(value);
  return v.includes('.') ? v.replace(/0+$/, '').replace(/\.$/, '') : v;
};

/** Serbian count form: 1 dan · 2–4 dana · 5 dana (one, few, many). */
export const plural = (n: number, one: string, few: string, many: string) => {
  const ten = n % 10;
  const hundred = n % 100;
  if (ten === 1 && hundred !== 11) return one;
  if (ten >= 2 && ten <= 4 && (hundred < 12 || hundred > 14)) return few;
  return many;
};

/** Edible yield (API fraction "0.8500") as a percentage for people: "85 %". */
export const formatYield = (fraction: string | null | undefined) =>
  fraction === null || fraction === undefined
    ? '—'
    : `${qty.format(Math.round(Number(fraction) * 10000) / 100)} %`;

/** "85" or "85,5" (percent) → API fraction "0.855"; empty → null. */
export const percentToFraction = (value: string) => {
  const v = toDecimal(value);
  if (v === null) return null;
  const n = Number(v);
  return Number.isFinite(n) ? String(Math.round(n * 100) / 10000) : v;
};

/** API fraction → percent text for an input ("0.85" → "85"). */
export const fractionToPercent = (fraction: string | null | undefined) =>
  fraction === null || fraction === undefined || fraction === ''
    ? ''
    : String(Math.round(Number(fraction) * 10000) / 100).replace('.', ',');

/** Accepts "12,5" or "12.5"; returns the API decimal string or null. */
export const toDecimal = (value: string) => {
  const v = value.trim().replace(',', '.');
  return v === '' ? null : v;
};

export const CATALOG_KEYS = {
  ingredients: ['admin', 'ingredients'] as const,
  ingredient: (id: string) => ['admin', 'ingredient', id] as const,
  options: ['admin', 'ingredient-options'] as const,
  allergens: ['admin', 'allergens'] as const,
  categories: ['admin', 'ingredient-categories'] as const,
  nutrients: ['admin', 'nutrients'] as const,
  suppliers: ['admin', 'suppliers'] as const,
  supplier: (id: string) => ['admin', 'supplier', id] as const,
  packaging: ['admin', 'packaging'] as const,
  recipes: ['admin', 'recipes'] as const,
  recipe: (id: string) => ['admin', 'recipe', id] as const,
  version: (id: string) => ['admin', 'recipe-version', id] as const,
  analysis: (id: string) => ['admin', 'recipe-analysis', id] as const,
  subRecipes: ['admin', 'sub-recipe-options'] as const,
};

/** First server-side message for a field (e.g. `lines.0.unit`), if any. */
export const fieldError = (error: unknown, field: string): string | undefined =>
  error instanceof ApiError ? error.fieldErrors[field]?.[0] : undefined;

export const UNIT_OPTIONS = Object.entries(UNIT_LABELS).map(([value, label]) => ({ value, label }));
export const CANONICAL_OPTIONS = Object.entries(CANONICAL_LABELS).map(([value, label]) => ({
  value,
  label,
}));
