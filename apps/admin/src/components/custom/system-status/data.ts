export const STATUS_LABELS = {
  ok: 'Sve radi',
  degraded: 'Delimično dostupno',
  down: 'Nedostupno',
  up: 'Dostupno',
} as const;

export const DEPENDENCY_LABELS = {
  database: 'Baza podataka (PostgreSQL)',
  redis: 'Redis (pozadinski poslovi)',
} as const;
