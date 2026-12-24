import { defineText } from '@/lib/i18n/locale';

export const TEXT = defineText({
  sr: {
    title: 'Šta ne smeš da jedeš?',
    intro: 'Označi alergene i odmah vidi koliko jela ih nema u sastojcima.',
    clear: 'Poništi izbor',
    of: (all: number) => `od ${all} jela sa menija`,
    without: 'nema u sastojcima',
    any: 'Označi alergen da vidiš razliku.',
    note: 'Ovo je pregled po sastojcima, ne potvrda da je jelo bezbedno za tebe. Kuvamo u zajedničkoj kuhinji, pa rizik unakrsnog kontakta proveravamo tek kad alergene prijaviš u nalogu.',
    policy: 'Kako postupamo sa alergenima',
  },
  en: {
    title: 'What can you not eat?',
    intro: 'Mark the allergens and see at once how many dishes do not have them as ingredients.',
    clear: 'Clear',
    of: (all) => `of ${all} dishes on the menu`,
    without: 'without as an ingredient',
    any: 'Mark an allergen to see the difference.',
    note: 'This is an overview by ingredients, not a confirmation that a dish is safe for you. We cook in a shared kitchen, so we check the risk of cross-contact once you declare your allergens in your account.',
    policy: 'How we handle allergens',
  },
});
