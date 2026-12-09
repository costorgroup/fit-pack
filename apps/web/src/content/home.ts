import type { TFeature } from '@/components/custom/feature-grid/types';

// Draft marketing copy; final wording requires business, legal and food-safety approval
// (docs/implementation-status.md). Avoid claims the operation cannot back up.

export const DELIVERY_MODE_FEATURES: readonly TFeature[] = [
  {
    title: 'Više dostava dnevno',
    body: 'Odvojene dostave za različite obroke u toku dana, u izabranim dvočasovnim terminima. Dostupno samo gde kuhinja i dostava to mogu da podrže.',
  },
  {
    title: 'Jedna dostava dnevno',
    body: 'Jedna pošiljka sa obrocima za taj dan, ujutru ili uveče. Pre potvrde vidite tačno za koje dane su obroci u paketu.',
  },
  {
    title: 'Dostava na dva dana',
    body: 'Jedna pošiljka za dva dana obroka, samo za jela odobrena za čuvanje u frižideru tokom tog perioda. Uz paket stižu uputstva za čuvanje i podgrevanje.',
  },
];

export const TRUST_FEATURES: readonly TFeature[] = [
  {
    title: 'Jasni rokovi za izmene',
    body: 'Za svaki dan vidite do kada možete da promenite obrok, adresu ili termin. Posle roka izmene idu preko podrške.',
  },
  {
    title: 'Alergeni nisu preferencije',
    body: 'Alergeni se vode odvojeno od namirnica koje ne volite. Ako ne možemo bezbedno da pripremimo obrok za vaš profil, nećemo ga ponuditi.',
  },
  {
    title: 'Transparentna cena',
    body: 'Cenu računa sistem za vaš konkretan plan, način dostave i zonu, sa stavkama pre plaćanja.',
  },
];
