/**
 * How long a plan lasts, as the customer sees it (ADR 038): a test day, a weekly and a
 * three-week subscription, the last two without or with weekends. Amounts come from the server.
 */
type TDurationLike = { id: string; label: string; isTrial: boolean; weeks?: number | null };
type TPriceLike = {
  durationId: string;
  packageTemplateId: string;
  portionTier: string;
  deliveryMode: string;
  daysPerWeek: number;
  grossAmount: string;
  mealDays: number;
};
type TPlanLike = {
  packageTemplateId: string | null;
  portionTier: string | null;
  deliveryMode: string | null;
};

export type TPlanChoice = {
  /** `durationId:daysPerWeek` */
  key: string;
  durationId: string;
  daysPerWeek: 5 | 7;
  label: string;
  description: string;
  amount: string;
  mealDays: number;
  /** The lowest price per day of the whole offer (only when a single choice has it). */
  bestPerDay: boolean;
};
export type TPlanChoiceGroup = {
  key: string;
  title: string;
  hint: string;
  isTrial: boolean;
  choices: TPlanChoice[];
};

const groupText = (d: TDurationLike) => {
  if (d.isTrial) return { title: 'Test obrok', hint: 'Jedan dan, bez pretplate. Jednom po kupcu.' };
  if (d.weeks === 1) return { title: 'Nedeljna pretplata', hint: 'Plaćate jednu nedelju.' };
  if (d.weeks === 3) return { title: 'Tronedeljna pretplata', hint: 'Plaćate tri nedelje.' };
  return { title: d.label, hint: '' };
};

export const planChoices = (
  durations: readonly TDurationLike[],
  prices: readonly TPriceLike[],
  plan: TPlanLike,
): TPlanChoiceGroup[] => {
  const cell = (durationId: string, days: number) =>
    prices.find(
      (p) =>
        p.durationId === durationId &&
        p.daysPerWeek === days &&
        p.packageTemplateId === plan.packageTemplateId &&
        p.portionTier === plan.portionTier &&
        p.deliveryMode === plan.deliveryMode,
    );
  const groups = [...durations]
    .sort((a, b) => Number(b.isTrial) - Number(a.isTrial) || (a.weeks ?? 0) - (b.weeks ?? 0))
    .map((d) => {
      // A test day may fall on any day the kitchen delivers.
      const days = d.isTrial ? ([cell(d.id, 7) ? 7 : 5] as const) : ([5, 7] as const);
      const choices = days.flatMap((n): TPlanChoice[] => {
        const price = cell(d.id, n);
        if (!price) return [];
        return [
          {
            key: `${d.id}:${n}`,
            durationId: d.id,
            daysPerWeek: n,
            label: d.isTrial ? '1 dan' : n === 7 ? 'Sa vikendom' : 'Bez vikenda',
            description: d.isTrial
              ? 'Probajte obroke pre nego što se odlučite.'
              : `${price.mealDays} dana sa obrocima, ${n === 7 ? 'svakog dana' : 'od ponedeljka do petka'}`,
            amount: price.grossAmount,
            mealDays: price.mealDays,
            bestPerDay: false,
          },
        ];
      });
      return { key: d.id, isTrial: d.isTrial, ...groupText(d), choices };
    })
    .filter((g) => g.choices.length > 0);

  // Rounded to 10 RSD per plan, so differences under 1% are the same price per day.
  const all = groups.flatMap((g) => g.choices);
  const perDay = (c: TPlanChoice) => Number(c.amount) / c.mealDays;
  const lowest = Math.min(...all.map(perDay));
  const best = all.filter((c) => perDay(c) <= lowest * 1.01);
  const bestGroup = groups.filter((g) => g.choices.some((c) => best.includes(c)));
  if (all.length > 1 && bestGroup.length === 1) for (const c of best) c.bestPerDay = true;
  return groups;
};

type TPackageLike = { id: string; kind: string; slots: readonly { code: string }[] };
export const PARTIAL_MEALS = ['BREAKFAST', 'LUNCH', 'DINNER'] as const;
export type TPartialMeal = (typeof PARTIAL_MEALS)[number];
export const PARTIAL_MEAL_LABELS: Record<TPartialMeal, string> = {
  BREAKFAST: 'Doručak',
  LUNCH: 'Ručak',
  DINNER: 'Večera',
};

const mainMeals = (p: TPackageLike) =>
  PARTIAL_MEALS.filter((m) => p.slots.some((s) => s.code === m));

/** The two main meals of a partial package. */
export const partialMealsOf = (p: TPackageLike | undefined): TPartialMeal[] =>
  p?.kind === 'PARTIAL' ? mainMeals(p) : [];

/** The partial package with exactly these two meals (and a snack), if it is on offer. */
export const partialPackageFor = <T extends TPackageLike>(
  packages: readonly T[],
  meals: readonly TPartialMeal[],
): T | undefined =>
  packages.find((p) => {
    const own = partialMealsOf(p);
    return meals.length === 2 && own.length === 2 && meals.every((m) => own.includes(m));
  });

/** Only the prices this diet pays: dearer diets have their own price group (ADR 040). */
export const pricesForProgram = <T extends { priceGroup: string }>(
  options:
    | { prices: readonly T[]; programs: readonly { id: string; priceGroup: string }[] }
    | null
    | undefined,
  programId: string | null,
): T[] => {
  const group = options?.programs.find((p) => p.id === programId)?.priceGroup ?? 'STANDARD';
  return (options?.prices ?? []).filter((p) => p.priceGroup === group);
};
export const PRICE_GROUPS = ['STANDARD', 'PLUS'] as const;
export type TPriceGroup = (typeof PRICE_GROUPS)[number];
export const PRICE_GROUP_LABELS: Record<TPriceGroup, string> = {
  STANDARD: 'Osnovna',
  PLUS: 'Plus',
};
