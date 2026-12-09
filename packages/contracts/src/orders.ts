/** Order, payment and calendar labels shared by the customer web and mobile apps. */

type TTone = 'success' | 'danger' | 'warning' | 'neutral' | 'info';

export const ORDER_STATUS_LABELS: Record<string, string> = {
  PENDING_PAYMENT: 'Čeka plaćanje',
  CONFIRMED: 'Potvrđena',
  CANCELLED: 'Otkazana',
  EXPIRED: 'Istekla',
};

export const PAYMENT_STATUS_LABELS: Record<string, string> = {
  UNPAID: 'Nije plaćeno',
  PENDING: 'Plaćanje u toku',
  PAID: 'Plaćeno',
  FAILED: 'Plaćanje nije uspelo',
  COD_PENDING: 'Gotovina pri dostavi',
  COD_COLLECTED: 'Gotovina naplaćena',
  REFUNDED: 'Vraćeno',
};

export const PAYMENT_METHOD_LABELS: Record<string, string> = {
  CARD: 'Kartica',
  IPS: 'IPS',
  COD: 'Gotovina',
  BANK_TRANSFER: 'Uplata na račun',
};

export const DAY_STATUS_LABELS: Record<string, string> = {
  SCHEDULED: 'Otvoren za izmene',
  LOCKED: 'Zaključan',
  IN_PRODUCTION: 'U pripremi',
  PACKED: 'Spakovan',
  SKIPPED: 'Pauziran',
  CANCELLED: 'Otkazan',
};
export const DAY_STATUS_TONES: Record<string, TTone> = {
  SCHEDULED: 'success',
  LOCKED: 'info',
  IN_PRODUCTION: 'info',
  PACKED: 'success',
  SKIPPED: 'neutral',
  CANCELLED: 'neutral',
};

/** Delivery (shipment) progress shown to customers (spec §14.5). */
export const DELIVERY_STATUS_LABELS: Record<string, string> = {
  SCHEDULED: 'Zakazano',
  PREPARING: 'U pripremi',
  PLANNED: 'Pakuje se',
  READY_FOR_DISPATCH: 'Spakovano',
  LOADED: 'Utovareno',
  OUT_FOR_DELIVERY: 'Na putu',
  DELIVERED: 'Isporučeno',
  FAILED: 'Neuspela dostava',
  CANCELLED: 'Otkazano',
};
export const DELIVERY_STATUS_TONES: Record<string, TTone> = {
  SCHEDULED: 'neutral',
  PREPARING: 'info',
  PLANNED: 'info',
  READY_FOR_DISPATCH: 'info',
  LOADED: 'info',
  OUT_FOR_DELIVERY: 'info',
  DELIVERED: 'success',
  FAILED: 'danger',
  CANCELLED: 'neutral',
};
/** Customer timeline steps: scheduled → preparing → packed → loaded → on the way → delivered. */
export const DELIVERY_TIMELINE = [
  { key: 'SCHEDULED', label: 'Zakazano' },
  { key: 'PREPARING', label: 'U pripremi' },
  { key: 'PACKED', label: 'Spakovano' },
  { key: 'LOADED', label: 'Utovareno' },
  { key: 'OUT_FOR_DELIVERY', label: 'Na putu' },
  { key: 'DELIVERED', label: 'Isporučeno' },
] as const;
/** Index of the reached timeline step for a delivery status (−1 for failed/cancelled). */
export const deliveryStep = (status: string): number =>
  ({
    SCHEDULED: 0,
    PREPARING: 1,
    PLANNED: 1,
    READY_FOR_DISPATCH: 2,
    LOADED: 3,
    OUT_FOR_DELIVERY: 4,
    DELIVERED: 5,
  })[status] ?? -1;

export const SELECTION_STATUS_LABELS: Record<string, string> = {
  PENDING_MENU: 'Čeka meni',
  SELECTED: 'Izabrano',
  ACTION_REQUIRED: 'Potreban izbor',
  SAFETY_REVIEW: 'Provera bezbednosti',
};

export const CHANGE_REQUEST_STATUS_LABELS: Record<string, string> = {
  PENDING_REVIEW: 'Na čekanju',
  APPROVED: 'Odobreno',
  REJECTED: 'Odbijeno',
  CANCELLED: 'Otkazano',
};

const instantFormat = new Intl.DateTimeFormat('sr-Latn-RS', {
  timeZone: 'Europe/Belgrade',
  weekday: 'short',
  day: 'numeric',
  month: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

/** "sub 28. 11. 14:00" in Belgrade time, for cutoffs and timestamps. */
export const formatInstant = (iso: string): string => instantFormat.format(new Date(iso));

/** "za 2 dana" / "za 5 h" / "za 20 min" / "isteklo" — rounded down. */
export const timeUntil = (iso: string, now = new Date()): string => {
  const ms = new Date(iso).getTime() - now.getTime();
  if (ms <= 0) return 'isteklo';
  const minutes = Math.floor(ms / 60_000);
  if (minutes < 60) return `za ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 48) return `za ${hours} h`;
  return `za ${Math.floor(hours / 24)} dana`;
};

/** Day statuses that still carry meals and a delivery. */
export const ACTIVE_DAY_STATUSES: ReadonlySet<string> = new Set([
  'SCHEDULED',
  'LOCKED',
  'IN_PRODUCTION',
  'PACKED',
]);

/**
 * What a customer reads while the box is on the road (ADR 015): the estimated range and how
 * many deliveries come first. Null when there is no live estimate.
 */
export const liveEtaText = (
  etaRange: string | null | undefined,
  stopsBefore: number | null | undefined,
): { title: string; detail: string } | null => {
  if (!etaRange) return null;
  const n = stopsBefore ?? 0;
  const few = n % 10 >= 2 && n % 10 <= 4 && !(n % 100 >= 12 && n % 100 <= 14);
  const queue =
    n === 0
      ? 'Vi ste sledeći.'
      : n % 10 === 1 && n % 100 !== 11
        ? `Pre vas je još ${n} dostava.`
        : `Pre vas su još ${n} ${few ? 'dostave' : 'dostava'}.`;
  return {
    title: `Kurir stiže okvirno ${etaRange}`,
    detail: `${queue} Procena se osvežava tokom vožnje.`,
  };
};
