import type { TPlanText } from './data';
import type { TPlanGroup, TPlanItem, TSavings } from './types';

/** "Jednodnevni", "Nedeljni" and "Tronedeljni paket"; the longer ones without and with weekends. */
export const toGroups = (
  prices: TPlanItem['prices'],
  meals: string,
  text: TPlanText,
): TPlanGroup[] => {
  const groups = new Map<string, TPlanItem[]>();
  const sorted = [...prices].sort((a, b) => a.consumptionDays - b.consumptionDays);
  for (const price of sorted) {
    const { consumptionDays: days, daysPerWeek } = price;
    const weekends = daysPerWeek === 7;
    const group =
      days === 1 ? text.groups[0]! : (text.groups[days / daysPerWeek] ?? text.otherGroup(days));
    const key = days === 1 ? '1' : `${days}-${daysPerWeek}`;
    const items = groups.get(group) ?? [];
    groups.set(group, items);
    const item = items.find((i) => i.key === key);
    if (item) {
      item.prices.push(price);
      continue;
    }
    items.push({
      key,
      title: days === 1 ? text.trial : weekends ? text.withWeekends : text.weekdays,
      description: days === 1 ? text.trialText(meals) : text.itemText(days, weekends, meals),
      prices: [price],
    });
  }
  return [...groups].map(([title, items]) => ({ title, items }));
};

const lowest = (prices: TPlanItem['prices']) =>
  Math.min(...prices.map((p) => Math.round(Number(p.grossAmount) * 100)));

/**
 * What the same number of separate one-day packages costs, and what the longer package saves.
 * `null` where nothing is saved, so no crossed-out price can appear without a real difference.
 */
export const savingsOf = (item: TPlanItem, oneDay: TPlanItem | undefined): TSavings | null => {
  const days = item.prices[0]?.consumptionDays ?? 1;
  if (!oneDay || days === 1) return null;
  const separately = lowest(oneDay.prices) * days;
  const saved = separately - lowest(item.prices);
  const percent = Math.floor((saved / separately) * 100);
  if (percent < 1) return null;
  return {
    separately: (separately / 100).toFixed(2),
    saved: (saved / 100).toFixed(2),
    percent,
  };
};
