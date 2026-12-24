import type { TIconName } from '@fitpack/theme';
import { defineText } from '@/lib/i18n/locale';

/** Icons of the published sections, in their order; a section added in admin gets the last one. */
export const SECTION_ICONS: TIconName[] = ['chefHat', 'shield', 'box', 'search', 'check'];

export const TEXT = defineText({
  sr: {
    allergens: 'Proveri alergene',
    menu: 'Pogledaj meni',
    example: 'Primer etikete',
    meal: 'Ćuretina sa pečenim batatom',
    values: '508 kcal · 43 g proteina',
    contains: ['Alergeni', 'mleko'],
    useBy: ['Upotrebiti do', 'datum na kutiji'],
    keep: ['Čuvati na', '0–4 °C'],
    batch: ['Serija', 'broj serije'],
  },
  en: {
    allergens: 'Check allergens',
    menu: 'See the menu',
    example: 'Example label',
    meal: 'Turkey with roasted sweet potato',
    values: '508 kcal · 43 g protein',
    contains: ['Allergens', 'milk'],
    useBy: ['Use by', 'date on the box'],
    keep: ['Keep at', '0–4 °C'],
    batch: ['Batch', 'batch number'],
  },
});
