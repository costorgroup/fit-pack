/** Nutrients shown on the card (full values are on the meal page). */
export const CARD_NUTRIENTS = ['ENERGY_KCAL', 'PROTEIN', 'CARBOHYDRATE', 'FAT'] as const;

export const NUTRIENT_SHORT: Record<(typeof CARD_NUTRIENTS)[number], string> = {
  ENERGY_KCAL: 'kcal',
  PROTEIN: 'proteini',
  CARBOHYDRATE: 'UH',
  FAT: 'masti',
};
