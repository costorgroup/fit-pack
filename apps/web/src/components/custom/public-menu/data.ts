import { defineText } from '@/lib/i18n/locale';

export const TEXT = defineText({
  sr: {
    title: 'Nedeljni meni',
    intro: 'Izaberi ishranu i dan. Za svaki obrok biraš šta ti se jede.',
    noteTitle: 'Alergeni i nutritivne vrednosti',
    noteBody:
      'Kuhinja je zajednička i potpuno odsustvo alergena ne garantujemo. Nutritivne vrednosti su procena za standardnu porciju; u aplikaciji vidiš porciju za svoj paket.',
    diet: 'Ishrana',
    day: 'Dan',
    noneForDiet: 'Za ovu ishranu u narednim danima još nema objavljenih obroka.',
    none: 'Meni za naredne dane još nije objavljen.',
    choose: (choose: number, count: number) => `biraš ${choose} od ${count}`,
    protein: (grams: string) => `${grams} g proteina`,
    allergens: (names: string) => `Alergeni: ${names}`,
    noAllergens: 'Alergeni: nema u sastojcima',
    unknownAllergens: 'Podaci o alergenima nisu potpuni',
    mayContain: (names: string) => `Može sadržati: ${names}`,
    crossContact: (names: string) => `Unakrsni kontakt: ${names}`,
  },
  en: {
    title: 'Weekly menu',
    intro: 'Choose your diet and a day. For every meal you pick what you feel like eating.',
    noteTitle: 'Allergens and nutrition values',
    noteBody:
      'We cook in a shared kitchen and cannot guarantee the complete absence of allergens. Nutrition values are an estimate for a standard portion; the app shows the portion for your package.',
    diet: 'Diet',
    day: 'Day',
    noneForDiet: 'There are no published meals for this diet in the coming days yet.',
    none: 'The menu for the coming days is not published yet.',
    choose: (choose, count) => `choose ${choose} of ${count}`,
    protein: (grams) => `${grams} g protein`,
    allergens: (names) => `Allergens: ${names}`,
    noAllergens: 'Allergens: none in the ingredients',
    unknownAllergens: 'Allergen information is incomplete',
    mayContain: (names) => `May contain: ${names}`,
    crossContact: (names) => `Cross-contact: ${names}`,
  },
});
