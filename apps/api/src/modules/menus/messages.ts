import type { TOptionReason, TProfileReason } from './calc/eligibility.js';

/** Serbian explanations, produced on the server so web and mobile show identical text. */

const label = (labels: ReadonlyMap<string, string>, code: string) =>
  (labels.get(code) ?? code).toLowerCase();

export const optionReasonMessage = (
  reason: TOptionReason,
  labels: ReadonlyMap<string, string>,
): string => {
  switch (reason.code) {
    case 'CONTAINS_ALLERGEN':
      return `Sadrži alergen koji ste prijavili: ${label(labels, reason.allergen)}.`;
    case 'MAY_CONTAIN_ALLERGEN':
      return `Može sadržati alergen koji ste prijavili: ${label(labels, reason.allergen)}.`;
    case 'CROSS_CONTACT_ALLERGEN':
      return `Rizik unakrsnog kontakta sa alergenom: ${label(labels, reason.allergen)}.`;
    case 'ALLERGEN_DATA_MISSING':
      return 'Podaci o alergenima nisu potvrđeni, pa obrok ne nudimo.';
    case 'PROFILE_NOT_ELIGIBLE':
      return 'Kuhinja trenutno ne može bezbedno da pripremi obroke za vaš profil alergena.';
    case 'PROFILE_REVIEW_REQUIRED':
      return 'Vaš profil alergena prvo mora da pregleda naš tim.';
    case 'HOLDING_NOT_VALIDATED':
      return 'Rok čuvanja ovog obroka još nije potvrđen za dostavu.';
    case 'HOLDING_TOO_SHORT':
      return 'Obrok nije odobren za izabrani način dostave (prekratak potvrđen rok čuvanja).';
    case 'NOT_IN_PROGRAM':
      return 'Nije deo izabranog programa ishrane.';
    case 'EXCLUDED_INGREDIENT':
      return `Sadrži namirnicu koju ste isključili: ${reason.ingredient.toLowerCase()}.`;
  }
};

export const profileReasonMessage = (
  reason: TProfileReason,
  labels: ReadonlyMap<string, string>,
): string => {
  switch (reason.code) {
    case 'DECLARATION_MISSING':
      return 'Još niste odgovorili na pitanje o alergenima.';
    case 'FOLLOW_UP_REQUESTED':
      return 'Tražili ste razgovor sa našim timom o alergenima — javićemo vam se pre poručivanja.';
    case 'POLICY_NOT_ACCEPTED':
      return 'Potvrdite pravila o alergenima i unakrsnom kontaktu.';
    case 'KITCHEN_NOT_CONTROLLED':
      return `Kuhinja radi sa alergenom „${label(labels, reason.allergen)}” bez potvrđene kontrole unakrsnog kontakta, pa ne možemo bezbedno da vas uslužimo.`;
    case 'KITCHEN_CONTROL_UNKNOWN':
      return `Kontrola unakrsnog kontakta za „${label(labels, reason.allergen)}” još nije potvrđena — potreban je pregled našeg tima.`;
  }
};
