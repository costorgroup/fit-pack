import type { TDeliveryZone } from '@fitpack/api-client';

/** Delivery to this zone costs extra (yellow on the map). */
export const hasSurcharge = (zone: Pick<TDeliveryZone, 'surcharge'>) => Number(zone.surcharge) > 0;
