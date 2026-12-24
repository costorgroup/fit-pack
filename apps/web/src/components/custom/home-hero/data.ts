import { defineText } from '@/lib/i18n/locale';

/** `points` are short promises under the actions; each is backed by a platform rule. */
export const TEXT = defineText({
  sr: {
    eyebrow: 'Zdravi obroci sa dostavom',
    title: 'Zdrava ishrana,',
    mark: 'bez kuvanja',
    lead: 'Izaberi ishranu i kalorije, a mi kuvamo i donosimo svih pet obroka odjednom. Tvoje je samo da podgreješ i uživaš.',
    plans: 'Izaberi paket',
    menu: 'Pogledaj meni',
    points: ['Šest vrsta ishrane', 'Kalorije i alergeni uz svako jelo', 'Probni dan bez pretplate'],
  },
  en: {
    eyebrow: 'Healthy meals, delivered',
    title: 'Healthy eating,',
    mark: 'no cooking',
    lead: 'Choose your diet and calories. We cook and bring all five meals at once, so all you do is heat them up and enjoy.',
    plans: 'Choose a package',
    menu: 'See the menu',
    points: [
      'Six diets',
      'Calories and allergens for every dish',
      'Trial day without a subscription',
    ],
  },
});
