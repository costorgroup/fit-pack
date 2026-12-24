export const PRICE_GROUPS = ['STANDARD', 'PLUS'] as const;
export type TPriceGroup = (typeof PRICE_GROUPS)[number];

/**
 * The price of one combination for a diet's price group (ADR 040). A book without its own price
 * for the group (every book from before the groups) charges the standard one.
 */
export const priceForGroup = <T extends { priceGroup: TPriceGroup }>(
  rows: readonly T[],
  group: TPriceGroup,
): T | undefined =>
  rows.find((r) => r.priceGroup === group) ?? rows.find((r) => r.priceGroup === 'STANDARD');

type TCombo = {
  packageTemplateId: string;
  durationId: string;
  portionTier: string;
  deliveryMode: string;
  daysPerWeek: number;
};
const comboKey = (p: TCombo) =>
  [p.packageTemplateId, p.durationId, p.portionTier, p.deliveryMode, p.daysPerWeek].join(':');

/** One price per combination and group, with the standard price where a group has none. */
export const pricesByGroup = <T extends TCombo & { priceGroup: TPriceGroup }>(
  rows: readonly T[],
): T[] => {
  const combos = new Map<string, T[]>();
  for (const row of rows) combos.set(comboKey(row), [...(combos.get(comboKey(row)) ?? []), row]);
  return [...combos.values()].flatMap((cells) =>
    PRICE_GROUPS.flatMap((priceGroup) => {
      const cell = priceForGroup(cells, priceGroup);
      return cell ? [{ ...cell, priceGroup }] : [];
    }),
  );
};
