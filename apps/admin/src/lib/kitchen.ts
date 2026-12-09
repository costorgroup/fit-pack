/** Labels, tones, dates and query keys for production, packing, stock and procurement (Phase 5). */

export const BATCH_STATUS_LABELS: Record<string, string> = {
  PLANNED: 'Planirana',
  IN_PROGRESS: 'U pripremi',
  QC_PENDING: 'Čeka kontrolu',
  APPROVED_FOR_PACKING: 'Odobrena za pakovanje',
  PACKED: 'Spakovana',
  RELEASED: 'Puštena',
  REJECTED: 'Odbačena',
};
export const BATCH_STATUS_TONES = {
  PLANNED: 'neutral',
  IN_PROGRESS: 'info',
  QC_PENDING: 'warning',
  APPROVED_FOR_PACKING: 'accent',
  PACKED: 'success',
  RELEASED: 'success',
  REJECTED: 'danger',
} as const;
export const batchTone = (s: string) =>
  BATCH_STATUS_TONES[s as keyof typeof BATCH_STATUS_TONES] ?? 'neutral';

export const PO_STATUS_LABELS: Record<string, string> = {
  DRAFT: 'Nacrt',
  SENT: 'Poslata',
  PARTIALLY_RECEIVED: 'Delimično primljena',
  RECEIVED: 'Primljena',
  CANCELLED: 'Otkazana',
};
export const PO_STATUS_TONES = {
  DRAFT: 'neutral',
  SENT: 'info',
  PARTIALLY_RECEIVED: 'warning',
  RECEIVED: 'success',
  CANCELLED: 'neutral',
} as const;
export const poTone = (s: string) =>
  PO_STATUS_TONES[s as keyof typeof PO_STATUS_TONES] ?? 'neutral';

export const MOVEMENT_LABELS: Record<string, string> = {
  RECEIPT: 'Prijem',
  CONSUME: 'Izdavanje',
  WASTE: 'Otpis',
  ADJUST: 'Korekcija',
  RETURN: 'Povraćaj',
};

export const LOT_STATUS_LABELS: Record<string, string> = {
  AVAILABLE: 'Dostupan',
  QUARANTINED: 'U karantinu',
  DISCARDED: 'Otpisan',
};

export const SELECTION_STATUS_LABELS: Record<string, string> = {
  PENDING_MENU: 'Meni nije objavljen',
  SELECTED: 'Izabran',
  ACTION_REQUIRED: 'Potreban izbor',
  SAFETY_REVIEW: 'Provera bezbednosti',
};

/** Today in the business time zone as `YYYY-MM-DD`. */
export const localToday = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Belgrade' }).format(new Date());

export const plusDays = (date: string, days: number) => {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

/** True when a decimal string is above zero. */
export const positive = (value: string | null | undefined) => !!value && Number(value) > 0;

export const KITCHEN_KEYS = {
  preview: (kitchenId: string | null, date: string) =>
    ['admin', 'production-preview', kitchenId, date] as const,
  plan: (planId: string | null) => ['admin', 'production-plan', planId] as const,
  manifests: (kitchenId: string | null, date: string) =>
    ['admin', 'manifests', kitchenId, date] as const,
  manifest: (id: string | null) => ['admin', 'manifest', id] as const,
  labels: (id: string | null) => ['admin', 'manifest-labels', id] as const,
  stock: (kitchenId: string | null) => ['admin', 'stock', kitchenId] as const,
  movements: (kitchenId: string | null, lotId: string | null) =>
    ['admin', 'stock-movements', kitchenId, lotId] as const,
  locations: (kitchenId: string | null) => ['admin', 'storage-locations', kitchenId] as const,
  procurementPlans: (kitchenId: string | null) =>
    ['admin', 'procurement-plans', kitchenId] as const,
  procurementPlan: (id: string | null) => ['admin', 'procurement-plan', id] as const,
  orders: (kitchenId: string | null) => ['admin', 'purchase-orders', kitchenId] as const,
  order: (id: string | null) => ['admin', 'purchase-order', id] as const,
};

/** Expiry date with the year only when it is not the current year (dry goods last >1 year). */
export const formatExpiry = (date: string, format: (d: string) => string) =>
  date.slice(0, 4) === localToday().slice(0, 4)
    ? format(date)
    : `${format(date)}${date.slice(0, 4)}.`;
