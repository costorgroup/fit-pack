import { DELIVERY_MODE_LABELS, type TDeliveryMode } from '@fitpack/contracts';

/** Labels, tones and query keys for menus, packages, delivery settings and pricing screens. */

export { DELIVERY_MODE_LABELS };
export const MODE_SHORT: Record<TDeliveryMode, string> = {
  MULTIPLE_DAILY: 'Po obroku (ukinuto)',
  DAILY: 'Dnevno',
  EVERY_TWO_DAYS: 'Na 2 dana',
};
export const modeShort = (mode: string) => MODE_SHORT[mode as TDeliveryMode] ?? mode;

export const CONTROL_LABELS = {
  ABSENT_FROM_SITE: 'Nema ga u kuhinji',
  CONTROLLED: 'Kontrolisan (potvrđene mere)',
  NOT_CONTROLLED: 'Bez potvrđene kontrole',
} as const;
export const CONTROL_TONES = {
  ABSENT_FROM_SITE: 'success',
  CONTROLLED: 'info',
  NOT_CONTROLLED: 'danger',
} as const;

export const MENU_STATUS_LABELS = { DRAFT: 'Nacrt', PUBLISHED: 'Objavljen', ARCHIVED: 'Arhiviran' };
export const MENU_STATUS_TONES = {
  DRAFT: 'neutral',
  PUBLISHED: 'success',
  ARCHIVED: 'neutral',
} as const;

export const PACKAGE_STATUS_LABELS = { DRAFT: 'Nacrt', ACTIVE: 'Aktivan', ARCHIVED: 'Arhiviran' };
export const PACKAGE_STATUS_TONES = {
  DRAFT: 'neutral',
  ACTIVE: 'success',
  ARCHIVED: 'neutral',
} as const;

export const BOOK_STATUS_LABELS = { DRAFT: 'Nacrt', PUBLISHED: 'Objavljen', ARCHIVED: 'Arhiviran' };

export const MARGIN_LABELS = {
  OK: 'U redu',
  BELOW_MIN: 'Ispod minimuma',
  LOSS: 'Gubitak',
  COST_UNKNOWN: 'Trošak nepoznat',
} as const;
export const MARGIN_TONES = {
  OK: 'success',
  BELOW_MIN: 'warning',
  LOSS: 'danger',
  COST_UNKNOWN: 'danger',
} as const;
export type TMarginStatus = keyof typeof MARGIN_LABELS;

export const WEEKDAYS = [
  { value: 1, label: 'Pon' },
  { value: 2, label: 'Uto' },
  { value: 3, label: 'Sre' },
  { value: 4, label: 'Čet' },
  { value: 5, label: 'Pet' },
  { value: 6, label: 'Sub' },
  { value: 7, label: 'Ned' },
] as const;

/** "HH:MM" ↔ minutes after midnight. */
export const toMinutes = (value: string) => {
  const [h, m] = value.split(':').map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
};
export const fromMinutes = (minutes: number) =>
  `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

/** Value for `<input type="datetime-local">` (browser local time) and back to ISO. */
export const toLocalInput = (date = new Date()) => {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours(),
  )}:${pad(date.getMinutes())}`;
};
export const fromLocalInput = (value: string) => new Date(value).toISOString();

export const formatDateTime = (iso: string | null | undefined) =>
  iso
    ? new Date(iso).toLocaleString('sr-Latn-RS', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '—';

export const PLAN_KEYS = {
  kitchens: ['admin', 'kitchens'] as const,
  kitchenSafety: (id: string) => ['admin', 'kitchen-safety', id] as const,
  programs: ['admin', 'programs'] as const,
  mealSlots: ['public', 'meal-slots'] as const,
  menus: ['admin', 'menus'] as const,
  menu: (id: string) => ['admin', 'menu', id] as const,
  menuRecipes: (kitchenId: string) => ['admin', 'menu-recipes', kitchenId] as const,
  packages: ['admin', 'packages'] as const,
  durations: ['admin', 'durations'] as const,
  promotions: ['admin', 'promotions'] as const,
  costs: (kitchenId: string) => ['admin', 'cost-assumptions', kitchenId] as const,
  books: ['admin', 'price-books'] as const,
  book: (id: string) => ['admin', 'price-book', id] as const,
  serviceAreas: ['admin', 'service-areas'] as const,
  delivery: (areaId: string) => ['admin', 'delivery-settings', areaId] as const,
  cities: ['public', 'cities'] as const,
};
