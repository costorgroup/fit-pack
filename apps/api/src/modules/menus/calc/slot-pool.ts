/**
 * Slots of the same kind share their dishes (ADR 041): the customer picks any two snacks of the
 * day, not one from each list. Own dishes come first, so priorities inside a slot stay.
 */
export const poolOptions = <TOption, TSlot extends { category: string; options: TOption[] }>(
  slots: readonly TSlot[],
): TSlot[] =>
  slots.map((slot) => ({
    ...slot,
    options: [
      ...slot.options,
      ...slots.filter((s) => s !== slot && s.category === slot.category).flatMap((s) => s.options),
    ],
  }));

type TBrowseOption = { optionId: string; items: { recipeSlug: string }[]; programIds: string[] };
type TBrowseSlot<TOption> = {
  code: string;
  label: string;
  mealCategory: string;
  choose: number;
  options: TOption[];
};

/**
 * The menu as it is read: one entry per kind of meal, with how many dishes a day includes.
 * `packageSlots`: slot codes of the customer's package (null = the full day).
 */
export const groupSlots = <TOption extends TBrowseOption>(
  slots: readonly TBrowseSlot<TOption>[],
  packageSlots: ReadonlySet<string> | null = null,
): TBrowseSlot<TOption>[] =>
  [...new Set(slots.map((s) => s.mealCategory))].map((category) => {
    const own = slots.filter((s) => s.mealCategory === category);
    const dishes = new Map<string, TOption>();
    for (const o of own.flatMap((s) => s.options)) {
      // The same dish on both lists is one choice.
      const key = `${o.items.map((i) => i.recipeSlug).join('+')}|${[...o.programIds].sort().join()}`;
      if (!dishes.has(key)) dishes.set(key, o);
    }
    const inPackage = own.filter((s) => packageSlots?.has(s.code)).length;
    const choose = inPackage || own.length;
    return {
      ...own[0]!,
      label:
        own.length > 1 && category === 'SNACK' ? (choose > 1 ? 'Užine' : 'Užina') : own[0]!.label,
      choose,
      options: [...dishes.values()],
    };
  });
