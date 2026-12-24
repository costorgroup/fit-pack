/**
 * Meals that share one list of dishes (ADR 041): both snacks of a day are one choice, "biraš 2 od
 * N", although the kitchen still knows each of them as its own meal slot.
 */
type TDish = { optionId: string; items: readonly { recipeSlug: string }[] };

export type TChoiceSlot<TOption extends TDish> = {
  slotCode: string;
  slotLabel: string;
  mealCategory: string;
  selectedOptionId: string | null;
  options: readonly TOption[];
};

export type TMealChoice<TOption extends TDish, TSlot extends TChoiceSlot<TOption>> = {
  key: string;
  label: string;
  slots: TSlot[];
  /** Every dish once; the chosen one when two menu entries serve the same dish. */
  options: TOption[];
};

/** "biraš 2 od 5" */
export const choiceHint = (choose: number, count: number) =>
  `biraš ${Math.min(choose, count)} od ${count}`;

const dishKey = (o: TDish) => o.items.map((i) => i.recipeSlug).join('+');

const selectedKey = <TOption extends TDish>(slot: TChoiceSlot<TOption>) => {
  const option = slot.options.find((o) => o.optionId === slot.selectedOptionId);
  return option ? dishKey(option) : null;
};

export const mealChoices = <TOption extends TDish, TSlot extends TChoiceSlot<TOption>>(
  slots: readonly (TSlot & TChoiceSlot<TOption>)[],
): TMealChoice<TOption, TSlot>[] =>
  [...new Set(slots.map((s) => s.mealCategory))].map((category) => {
    const own = slots.filter((s) => s.mealCategory === category);
    const selected = new Set(own.map((s) => s.selectedOptionId));
    const dishes = new Map<string, TOption>();
    for (const o of own.flatMap((s) => s.options)) {
      const key = dishKey(o);
      if (!dishes.has(key) || selected.has(o.optionId)) dishes.set(key, o);
    }
    return {
      key: own[0]!.slotCode,
      label: own.length > 1 && category === 'SNACK' ? 'Užine' : own[0]!.slotLabel,
      slots: own,
      options: [...dishes.values()],
    };
  });

/**
 * Which dishes are ticked and which slot the next one goes to. `released` holds slots the customer
 * unticked but has not filled again; the server keeps their old meal until then.
 */
export const choiceState = <TOption extends TDish, TSlot extends TChoiceSlot<TOption>>(
  choice: TMealChoice<TOption, TSlot>,
  released: ReadonlySet<string>,
) => {
  const taken = new Map<string, TSlot>();
  const open: TSlot[] = [];
  for (const slot of choice.slots) {
    const key = selectedKey<TOption>(slot);
    if (key === null || released.has(slot.slotCode) || taken.has(key)) open.push(slot);
    else taken.set(key, slot);
  }
  return {
    open,
    checked: choice.options.filter((o) => taken.has(dishKey(o))).map((o) => o.optionId),
    /** The slot that serves this dish on the server, released or not. */
    slotOf: (optionId: string) => {
      const option = choice.options.find((o) => o.optionId === optionId);
      if (!option) return undefined;
      const key = dishKey(option);
      return taken.get(key) ?? choice.slots.find((s) => selectedKey<TOption>(s) === key);
    },
  };
};
