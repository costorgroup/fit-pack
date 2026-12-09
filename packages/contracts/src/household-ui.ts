/** What can be taken over from another person in the household (ADR 020). */
export type THouseholdCopyPart = 'ADDRESS' | 'FOOD_PREFERENCES' | 'ALLERGENS';

export const HOUSEHOLD_COPY_OPTIONS: ReadonlyArray<{
  value: THouseholdCopyPart;
  label: string;
  hint: string;
}> = [
  { value: 'ADDRESS', label: 'Adresa dostave', hint: 'Ista adresa, sprat i napomena za dostavu.' },
  {
    value: 'FOOD_PREFERENCES',
    label: 'Namirnice koje ne jede',
    hint: 'Dodaje se onome što osoba već izbegava.',
  },
  {
    value: 'ALLERGENS',
    label: 'Alergeni, kao predlog',
    hint: 'Osoba ih i dalje sama potvrđuje u koraku Alergeni. Nije moguće kad je već odgovorila.',
  },
];

/** Shown before sending a takeover invite. */
export const HOUSEHOLD_INVITE_TEXT =
  'Šaljemo link na adresu te osobe. Kad postavi lozinku, profil postaje njen nalog sa istom adresom, alergenima, planom i istorijom, a vi ga više ne vidite i ne menjate. Poziv je za punoletne osobe.';
