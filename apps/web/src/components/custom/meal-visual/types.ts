export type TMacro = {
  key: 'protein' | 'carbs' | 'fat';
  grams: number;
  /** Bar scale reference (grams that fill the bar). */
  max: number;
};

export type TExampleMeal = {
  kcal: number;
  /** Share of a 2000 kcal reference day shown by the ring (0–1). */
  dayShare: number;
  macros: readonly TMacro[];
  deliverySlot: string;
};
