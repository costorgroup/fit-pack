import type { TExampleMeal } from './types';

/**
 * Illustrative example only (clearly captioned on the page). Real values come from recipe
 * nutrition calculations in Phase 2 and must never be hard-coded.
 */
export const EXAMPLE_MEAL: TExampleMeal = {
  name: 'Piletina, kinoa i avokado',
  kcal: 520,
  dayShare: 0.26,
  macros: [
    { key: 'protein', label: 'Proteini', grams: 42, max: 50 },
    { key: 'carbs', label: 'Ugljeni hidrati', grams: 48, max: 80 },
    { key: 'fat', label: 'Masti', grams: 16, max: 40 },
  ],
  tags: ['Bez glutena', 'Visok protein'],
  deliverySlot: '11:00–13:00',
};

/** Fixed illustration colors (food looks the same in light and dark mode). */
export const FOOD = {
  plate: '#FFFFFF',
  plateInner: '#F7F4EC',
  plateRim: '#E9E4D6',
  grain: '#EBD9A3',
  grainDot: '#D6BC74',
  leafDark: '#3F7A1F',
  leaf: '#6FA83A',
  leafLight: '#9BCB5B',
  chicken: '#E7B77B',
  chickenGrill: '#B07339',
  avocadoSkin: '#3F6A12',
  avocado: '#B9D46F',
  avocadoInner: '#E4EEB0',
  pit: '#8A5A2B',
  tomato: '#E2533B',
  tomatoShine: '#F59A84',
  corn: '#F2C14E',
  lemon: '#F7DC5C',
  lemonPeel: '#E9B92E',
  sesame: '#FFF6DE',
} as const;

/** Ring geometry for the calorie card. */
export const RING = { radius: 26, stroke: 7 } as const;
export const RING_CIRCUMFERENCE = 2 * Math.PI * RING.radius;
