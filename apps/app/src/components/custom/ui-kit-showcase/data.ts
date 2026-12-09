/** Example content for the development-only component gallery (not real menu data). */
export const DELIVERY_SLOTS = [
  { value: 'morning', label: 'Jutro · 07:00–09:00' },
  { value: 'noon', label: 'Podne · 11:00–13:00' },
  { value: 'evening', label: 'Veče · 18:00–20:00' },
  { value: 'night', label: 'Kasno veče · 20:00–22:00', disabled: true },
];

export const PLAN_OPTIONS = [
  { value: 'lunch', label: 'Ručak', description: '1 obrok dnevno, radnim danima', meta: 'primer' },
  { value: 'day', label: 'Ceo dan', description: '3 obroka + užina', meta: 'primer' },
  { value: 'custom', label: 'Po izboru', description: 'Dostupno u Fazi 3', disabled: true },
];

export const DIET_TAGS = ['Bez glutena', 'Vegetarijanski', 'Visok protein', 'Bez laktoze', 'Ljuto'];

export const VIEW_OPTIONS = [
  { value: 'week', label: 'Nedelja' },
  { value: 'day', label: 'Dan' },
  { value: 'list', label: 'Lista' },
] as const;

export const ICONS = {
  search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14Zm9 3-4.35-4.35',
  plus: 'M12 5v14M5 12h14',
  heart: 'M12 20s-7.5-4.6-7.5-10A4.5 4.5 0 0 1 12 7.2 4.5 4.5 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10Z',
  arrow: 'M5 12h14m-6-6 6 6-6 6',
} as const;
