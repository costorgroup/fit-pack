import type { TLevelEffect } from '@fitpack/contracts';
import { defineText } from '@/lib/i18n/locale';

const EFFECTS_SR: Record<TLevelEffect, string> = {
  LOSE: 'obično za mršavljenje',
  MAINTAIN: 'obično za održavanje težine',
  GAIN: 'obično za gojenje',
};
const EFFECTS_EN: Record<TLevelEffect, string> = {
  LOSE: 'usually for losing weight',
  MAINTAIN: 'usually for keeping your weight',
  GAIN: 'usually for gaining weight',
};
const srDays = (days: number) => `${days} ${days % 10 === 1 && days % 100 !== 11 ? 'dan' : 'dana'}`;

export const TEXT = defineText({
  sr: {
    title: 'Planovi i cene',
    none: 'Cene za ovaj grad još nisu objavljene. Svrati uskoro.',
    intro: (name: string, male: boolean, effect: TLevelEffect) =>
      `${name} je ${male ? 'za muškarce' : 'za žene'} ${EFFECTS_SR[effect]}. Ne znaš koliko ti treba? Predložićemo ti pri poručivanju.`,
    deliveryTitle: 'Kako dostavljamo',
    delivery: 'Jednom dnevno, svi obroci odjednom:',
    evening: (windows: string) => `veče pre, ${windows}`,
    morning: (windows: string) => `ujutru istog dana, ${windows}`,
    or: ' ili ',
    diet: 'Ishrana',
    sex: 'Pol',
    women: 'Žene',
    men: 'Muškarci',
    calories: 'Kalorije dnevno',
    full: 'Tri obroka i dve užine',
    two: 'Dva obroka i užina',
    groups: { 0: 'Jednodnevni paket', 1: 'Nedeljni paket', 3: 'Tronedeljni paket' } as Record<
      number,
      string
    >,
    otherGroup: (days: number) => `Paket od ${srDays(days)}`,
    trial: 'Probni dan',
    withWeekends: 'Sa vikendom',
    weekdays: 'Bez vikenda',
    trialText: (meals: string) => `Jedan dan, bez pretplate. ${meals}.`,
    itemText: (days: number, weekends: boolean, meals: string) =>
      `${srDays(days)}, ${weekends ? 'uključujući vikend' : 'samo radnim danima'}. ${meals} dnevno.`,
    partial:
      'Želim parcijalni paket: jedna užina i dva obroka po izboru (doručak, ručak ili večera)',
    note: 'Precrtana cena je cena probnog dana puta broj dana u paketu. Cene su sa PDV-om. Tačan iznos za svoju adresu vidiš pre plaćanja, a svaki sledeći period plaćaš po ceni koja važi u trenutku obnove.',
    from: (price: string) => `od ${price}`,
    separately: 'Cena pojedinačnih dana',
    save: (amount: string) => `Štediš ${amount}`,
    perDay: (price: string) => `${price} po danu`,
  },
  en: {
    title: 'Plans and prices',
    none: 'Prices for this city are not published yet. Check back soon.',
    intro: (name, male, effect) =>
      `For ${male ? 'men' : 'women'}, ${name} is ${EFFECTS_EN[effect]}. Not sure how much you need? We will suggest it when you order.`,
    deliveryTitle: 'How we deliver',
    delivery: 'Once a day, all meals together:',
    evening: (windows) => `the evening before, ${windows}`,
    morning: (windows) => `in the morning of the same day, ${windows}`,
    or: ' or ',
    diet: 'Diet',
    sex: 'Sex',
    women: 'Women',
    men: 'Men',
    calories: 'Calories per day',
    full: 'Three meals and two snacks',
    two: 'Two meals and a snack',
    groups: { 0: 'One-day package', 1: 'One-week package', 3: 'Three-week package' },
    otherGroup: (days) => `${days}-day package`,
    trial: 'Trial day',
    withWeekends: 'With weekends',
    weekdays: 'Without weekends',
    trialText: (meals) => `One day, no subscription. ${meals}.`,
    itemText: (days, weekends, meals) =>
      `${days} days, ${weekends ? 'weekends included' : 'weekdays only'}. ${meals} a day.`,
    partial:
      'I want a partial package: one snack and two meals of my choice (breakfast, lunch or dinner)',
    note: 'The crossed-out price is the price of the trial day times the number of days in the package. Prices include VAT. You see the exact amount for your address before you pay, and you pay for every next period at the price valid when it renews.',
    from: (price) => `from ${price}`,
    separately: 'Price of single days',
    save: (amount) => `You save ${amount}`,
    perDay: (price) => `${price} per day`,
  },
});
export type TPlanText = (typeof TEXT)['sr'];
