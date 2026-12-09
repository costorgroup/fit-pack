/** Labels, tones and query keys for dispatch, routes, drivers and cash (Phase 6). */

export const SHIPMENT_STATUS_LABELS: Record<string, string> = {
  PLANNED: 'Čeka pakovanje',
  READY_FOR_DISPATCH: 'Spremna',
  LOADED: 'Utovarena',
  OUT_FOR_DELIVERY: 'Na putu',
  DELIVERED: 'Isporučena',
  FAILED: 'Neuspela',
  CANCELLED: 'Otkazana',
};
const SHIPMENT_TONES = {
  PLANNED: 'neutral',
  READY_FOR_DISPATCH: 'info',
  LOADED: 'info',
  OUT_FOR_DELIVERY: 'accent',
  DELIVERED: 'success',
  FAILED: 'danger',
  CANCELLED: 'neutral',
} as const;
export const shipmentTone = (s: string) =>
  SHIPMENT_TONES[s as keyof typeof SHIPMENT_TONES] ?? 'neutral';

export const ROUTE_STATUS_LABELS: Record<string, string> = {
  PLANNED: 'Planirana',
  IN_PROGRESS: 'U toku',
  COMPLETED: 'Završena',
  CANCELLED: 'Otkazana',
};
const ROUTE_TONES = {
  PLANNED: 'neutral',
  IN_PROGRESS: 'accent',
  COMPLETED: 'success',
  CANCELLED: 'neutral',
} as const;
export const routeTone = (s: string) => ROUTE_TONES[s as keyof typeof ROUTE_TONES] ?? 'neutral';

export const STOP_STATUS_LABELS: Record<string, string> = {
  PENDING: 'Sledi',
  ARRIVED: 'Na adresi',
  COMPLETED: 'Isporučeno',
  FAILED: 'Neuspelo',
};
const STOP_TONES = {
  PENDING: 'neutral',
  ARRIVED: 'info',
  COMPLETED: 'success',
  FAILED: 'danger',
} as const;
export const stopTone = (s: string) => STOP_TONES[s as keyof typeof STOP_TONES] ?? 'neutral';

export const EXCEPTION_LABELS: Record<string, string> = {
  CUSTOMER_ABSENT: 'Kupac nije na adresi',
  WRONG_ADDRESS: 'Pogrešna adresa',
  DAMAGED: 'Oštećeno pakovanje',
  TEMPERATURE: 'Temperatura van granica',
  PAYMENT_REFUSED: 'Pouzeće nije plaćeno',
  MISSING_PACKAGE: 'Kutija nedostaje',
  EXPIRED: 'Istekao rok upotrebe',
  OTHER: 'Drugo',
};
/** Reasons a driver can report at a stop (before departure only missing/damaged). */
export const FAIL_REASONS = Object.keys(EXCEPTION_LABELS);

export const CASH_STATUS_LABELS: Record<string, string> = {
  OPEN: 'Otvorena',
  SUBMITTED: 'Predata',
  RECONCILED: 'Usaglašena',
};

export const MODE_LABELS: Record<string, string> = {
  MULTIPLE_DAILY: 'Po obroku (ukinuto)',
  DAILY: 'Dnevno',
  EVERY_TWO_DAYS: 'Na dva dana',
};

/** "18:25" in Belgrade time for an ISO instant. */
export const clockTime = (iso: string | null | undefined) =>
  iso
    ? new Date(iso).toLocaleTimeString('sr-Latn-RS', {
        hour: '2-digit',
        minute: '2-digit',
        timeZone: 'Europe/Belgrade',
      })
    : '—';

export const DELIVERY_KEYS = {
  shipments: (kitchenId: string | null, date: string) =>
    ['admin', 'shipments', kitchenId, date] as const,
  routes: (kitchenId: string | null, date: string) => ['admin', 'routes', kitchenId, date] as const,
  exceptions: (kitchenId: string | null) => ['admin', 'delivery-exceptions', kitchenId] as const,
  report: (kitchenId: string | null, from: string, to: string) =>
    ['admin', 'operations-report', kitchenId, from, to] as const,
  vehicles: (kitchenId: string | null) => ['admin', 'vehicles', kitchenId] as const,
  drivers: (kitchenId: string | null) => ['admin', 'drivers', kitchenId] as const,
  cash: (kitchenId: string | null, date: string) => ['admin', 'cash', kitchenId, date] as const,
  driverToday: (date: string) => ['driver', 'today', date] as const,
  driverShift: (date: string) => ['driver', 'cash-shift', date] as const,
};

/** Where travel times come from (ADR 015), in words for dispatchers and drivers. */
export const etaSourceLabel = (source: string | null | undefined) => {
  if (!source) return '—';
  if (source === 'development-haversine') return 'vazdušna linija (razvojni adapter)';
  if (source === 'osrm') return 'putna mreža (OSRM, bez saobraćaja uživo)';
  if (source.startsWith('development-haversine')) return 'procena — OSRM trenutno nedostupan';
  return source;
};

/** Running routes are refreshed every minute while a page shows them. */
export const LIVE_REFRESH_MS = 60_000;

type TStats = {
  deliveries: number;
  avgMinutesPerDelivery: number | null;
  avgTravelMinutes: number | null;
  avgStopMinutes: number | null;
  onTimePercent: number | null;
};

const minutesText = (m: number | null) =>
  m === null ? '—' : `${m.toLocaleString('sr-RS', { maximumFractionDigits: 1 })} min`;

/** "Ø 14 min po dostavi · 9 min vožnje do adrese · 96 % na vreme" (last 30 days, ADR 027). */
export const driverStatsLine = (s: TStats) => {
  if (s.deliveries === 0 && s.avgMinutesPerDelivery === null) {
    return 'još nema dostava u poslednjih 30 dana';
  }
  return [
    s.avgMinutesPerDelivery === null
      ? `${s.deliveries} dostava`
      : `Ø ${minutesText(s.avgMinutesPerDelivery)} po dostavi`,
    s.avgTravelMinutes === null ? null : `${minutesText(s.avgTravelMinutes)} vožnje do adrese`,
    s.onTimePercent === null ? null : `${s.onTimePercent} % na vreme`,
  ]
    .filter(Boolean)
    .join(' · ');
};

export { minutesText };
