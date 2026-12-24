import type { TIconName } from '@fitpack/theme';
import { defineText } from '@/lib/i18n/locale';

/** Icons of the categories seeded in admin; any other category gets the question mark. */
export const CATEGORY_ICONS: Record<string, TIconName> = {
  Plan: 'calendar',
  Alergeni: 'shield',
  Dostava: 'deliveries',
  Plaćanje: 'wallet',
  Privatnost: 'lock',
};

export const TEXT = defineText({
  sr: {
    title: 'Česta pitanja',
    intro: 'Sve o planovima, alergenima, dostavi i plaćanju na jednom mestu.',
    search: 'Pretraži pitanja',
    placeholder: 'Pretraži, npr. pauza ili dostava',
    soon: 'Pitanja uskoro objavljujemo.',
    none: 'Nema pitanja za ovu pretragu.',
    helpTitle: 'Nema odgovora na tvoje pitanje?',
    helpBody: 'Piši nam i pomoći ćemo ti oko plana, dostave ili alergena.',
    contact: 'Kontaktiraj nas',
  },
  en: {
    title: 'Frequently asked questions',
    intro: 'Everything about plans, allergens, delivery and payment in one place.',
    search: 'Search the questions',
    placeholder: 'Search, e.g. pause or delivery',
    soon: 'Questions are coming soon.',
    none: 'No questions match this search.',
    helpTitle: 'Didn’t find your answer?',
    helpBody: 'Write to us and we will help you with your plan, delivery or allergens.',
    contact: 'Contact us',
  },
});
