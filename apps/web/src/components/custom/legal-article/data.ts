import { defineText } from '@/lib/i18n/locale';

export const TEXT = defineText({
  sr: {
    missingTitle: 'Dokument trenutno nije objavljen',
    missingBody:
      'Važeća verzija ovog dokumenta trenutno nije dostupna. Pokušaj ponovo kasnije ili nam piši preko stranice Kontakt.',
    serbianOnly: '',
    version: 'Verzija',
    inForceFrom: 'na snazi od',
    until: 'do',
    earlier: 'ranije verzije',
    superseded: 'Ova verzija više nije na snazi',
    seeCurrent: 'Pogledaj važeću verziju.',
    draftTitle: 'Nacrt — čeka pravni pregled',
    draftBody: 'Ovaj tekst još nije pravno pregledan.',
    versions: 'verzije',
    immutable: 'Svaka objavljena verzija ostaje dostupna neizmenjena.',
    current: 'Važeća verzija',
    none: 'Još nijedna verzija nije objavljena.',
    inForce: 'Na snazi',
  },
  en: {
    missingTitle: 'This document is not published right now',
    missingBody:
      'The version in force is not available right now. Try again later or write to us through the Contact page.',
    serbianOnly: 'This document is available only in Serbian.',
    version: 'Version',
    inForceFrom: 'in force from',
    until: 'to',
    earlier: 'earlier versions',
    superseded: 'This version is no longer in force',
    seeCurrent: 'See the version in force.',
    draftTitle: 'Draft: waiting for legal review',
    draftBody: 'This text has not been legally reviewed yet.',
    versions: 'versions',
    immutable: 'Every published version stays available unchanged.',
    current: 'Version in force',
    none: 'No version has been published yet.',
    inForce: 'In force',
  },
});
