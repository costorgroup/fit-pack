import type { TBadgeTone } from '@fitpack/ui-web';

export const CATEGORIES_KEY = ['admin', 'cookies', 'categories'] as const;
export const DEFINITIONS_KEY = ['admin', 'cookies', 'definitions'] as const;
export const DRAFT_KEY = ['admin', 'cookies', 'draft'] as const;
export const REVISIONS_KEY = ['admin', 'cookies', 'revisions'] as const;

export const APPLICATION_LABELS: Record<string, string> = {
  WEBSITE: 'Sajt',
  APP: 'Aplikacija za kupce',
  ADMIN: 'Administracija',
  API: 'API (kolačići prijave)',
  MOBILE: 'Mobilna aplikacija',
};

export const PARTY_LABELS: Record<string, string> = {
  FIRST_PARTY: 'FitPack (prva strana)',
  THIRD_PARTY: 'Treća strana',
};

export const DURATION_LABELS: Record<string, string> = {
  SESSION: 'Do zatvaranja pregledača',
  MINUTES: 'Minuta',
  HOURS: 'Sati',
  DAYS: 'Dana',
  MONTHS: 'Meseci',
  YEARS: 'Godina',
  PERSISTENT: 'Dok se ne obriše',
};

export const PUBLISH_STATE: Record<string, { label: string; tone: TBadgeTone }> = {
  PUBLISHED: { label: 'Objavljeno', tone: 'success' },
  NEW: { label: 'Novo — nije objavljeno', tone: 'warning' },
  CHANGED: { label: 'Izmenjeno — nije objavljeno', tone: 'warning' },
  ARCHIVED_UNPUBLISHED: { label: 'Arhivirano — još objavljeno', tone: 'warning' },
  ARCHIVED: { label: 'Arhivirano', tone: 'neutral' },
};

export const UNPUBLISHED_NOTE =
  'Izmene ne menjaju ništa za posetioce dok ih ne objavite u „Objava i istorija saglasnosti”.';
