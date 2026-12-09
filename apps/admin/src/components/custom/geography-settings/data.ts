import { ApiError } from '@fitpack/api-client';
import type { TBadgeTone } from '@fitpack/ui-web';
import { errorLines, errorMessage } from '@/lib/catalog';

export const GEOGRAPHY_QUERY_KEY = ['admin', 'geography'] as const;

export const AREA_STATUS: Record<string, { label: string; tone: TBadgeTone }> = {
  PLANNED: { label: 'U pripremi', tone: 'info' },
  ACTIVE: { label: 'Aktivna', tone: 'success' },
  PAUSED: { label: 'Pauzirana', tone: 'warning' },
};

export const SAFETY_STATUS: Record<string, { label: string; tone: TBadgeTone }> = {
  NOT_APPROVED: { label: 'Nije odobrena', tone: 'danger' },
  UNDER_REVIEW: { label: 'U pregledu', tone: 'warning' },
  APPROVED: { label: 'Odobrena', tone: 'success' },
  SUSPENDED: { label: 'Suspendovana', tone: 'danger' },
};

/** A starting polygon around a point (≈2 km), for the operator to replace with the real zone. */
export const sampleZone = (lat: number, lng: number) =>
  JSON.stringify(
    {
      type: 'Polygon',
      coordinates: [
        [
          [lng - 0.02, lat - 0.015],
          [lng + 0.02, lat - 0.015],
          [lng + 0.02, lat + 0.015],
          [lng - 0.02, lat + 0.015],
          [lng - 0.02, lat - 0.015],
        ],
      ],
    },
    null,
    2,
  );

/** "43,72" or "43.72" → number (NaN when empty or invalid). */
export const toCoordinate = (value: string) =>
  value.trim() === '' ? Number.NaN : Number(value.replace(',', '.'));

/** API errors with their field lines; local errors (e.g. invalid JSON) with their own text. */
export const geographyError = (error: unknown) =>
  [
    error instanceof ApiError || !(error instanceof Error) ? errorMessage(error) : error.message,
    ...errorLines(error),
  ].join(' ');
