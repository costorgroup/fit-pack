/** Example content for the development-only component showcase (not real menu data). */
export const DELIVERY_SLOTS = [
  { value: 'morning', label: 'Jutro · 07:00–09:00' },
  { value: 'noon', label: 'Podne · 11:00–13:00' },
  { value: 'evening', label: 'Veče · 18:00–20:00' },
  { value: 'night', label: 'Kasno veče · 20:00–22:00', disabled: true },
];

export const PLAN_OPTIONS = [
  { value: 'lunch', label: 'Ručak', description: '1 obrok dnevno', meta: 'primer' },
  { value: 'day', label: 'Ceo dan', description: '3 obroka + užina', meta: 'primer' },
];

export const DIET_TAGS = ['Bez glutena', 'Vegetarijanski', 'Visok protein', 'Bez laktoze'];

export const VIEW_OPTIONS = [
  { value: 'week', label: 'Nedelja' },
  { value: 'day', label: 'Dan' },
] as const;
