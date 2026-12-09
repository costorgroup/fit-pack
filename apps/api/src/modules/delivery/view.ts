import { type Prisma } from '../../generated/prisma/client.js';
import { fromDbDate, localTimeToInstant, minuteLabel } from '../../common/time/local-date.js';
import { dec } from '../catalog/calc/decimal.js';
import { etaRange } from './calc/routing.js';
import type { RouteDto, ShipmentDto, StopDto, StopShipmentDto } from './dto/delivery.dto.js';

type TDb = Prisma.TransactionClient;

export const windowLabel = (start: number, end: number) =>
  `${minuteLabel(start)}–${minuteLabel(end)}`;

export type TAddressSnapshot = {
  street: string;
  houseNumber: string;
  entrance?: string | null;
  floor?: string | null;
  apartment?: string | null;
  intercom?: string | null;
  deliveryNotes?: string | null;
  city?: string | null;
};

export const addressLabel = (a: TAddressSnapshot) =>
  [
    `${a.street} ${a.houseNumber}`,
    a.entrance ? `ulaz ${a.entrance}` : null,
    a.floor ? `sprat ${a.floor}` : null,
    a.apartment ? `stan ${a.apartment}` : null,
    a.intercom ? `interfon ${a.intercom}` : null,
  ]
    .filter(Boolean)
    .join(', ');

export const shipmentInclude = {
  subscription: { include: { order: true, user: { include: { customerProfile: true } } } },
  manifest: { include: { units: { select: { id: true, code: true, status: true } } } },
  scans: { select: { packageUnitId: true, type: true, routeId: true } },
  collection: true,
  stop: { include: { route: { select: { id: true, code: true } } } },
} satisfies Prisma.DeliveryBatchInclude;

export type TShipmentRow = Prisma.DeliveryBatchGetPayload<{ include: typeof shipmentInclude }>;

const liveUnits = (s: TShipmentRow) =>
  (s.manifest?.units ?? []).filter((u) => u.status !== 'DISCARDED');
/** Units scanned into the vehicle of the box's current route. */
const loaded = (s: TShipmentRow) =>
  s.stop ? s.scans.filter((x) => x.type === 'PICKUP' && x.routeId === s.stop!.route.id).length : 0;

export const customerName = (s: TShipmentRow) =>
  s.subscription.user.customerProfile?.displayName ?? s.subscription.user.email;

export const toShipmentDto = (s: TShipmentRow, mealCount: number): ShipmentDto => {
  const a = s.addressSnapshot as TAddressSnapshot;
  return {
    id: s.id,
    dispatchDate: fromDbDate(s.dispatchDate),
    windowLabel: windowLabel(s.windowStartMinute, s.windowEndMinute),
    windowStartMinute: s.windowStartMinute,
    windowEndMinute: s.windowEndMinute,
    deliveryMode: s.deliveryMode,
    consumptionDates: s.consumptionDates.map(fromDbDate),
    customer: customerName(s),
    orderNumber: s.subscription.order.number,
    address: addressLabel(a),
    deliveryNotes: a.deliveryNotes ?? null,
    lat: dec(s.lat).toFixed(6),
    lng: dec(s.lng).toFixed(6),
    status: s.status,
    mealCount,
    unitCount: liveUnits(s).length,
    loadedCount: loaded(s),
    codAmount: dec(s.codAmount).toFixed(2),
    codCollected: !!s.collection,
    routeId: s.stop?.route.id ?? null,
    routeCode: s.stop?.route.code ?? null,
    stopId: s.stopId,
    onTime: s.onTime,
    deliveredAt: s.deliveredAt?.toISOString() ?? null,
  };
};

const toStopShipment = (s: TShipmentRow): StopShipmentDto => ({
  id: s.id,
  customer: customerName(s),
  orderNumber: s.subscription.order.number,
  status: s.status,
  unitCount: liveUnits(s).length,
  loadedCount: loaded(s),
  unitCodes: liveUnits(s).map((u) => u.code),
  consumptionDates: s.consumptionDates.map(fromDbDate),
  codAmount: dec(s.codAmount).toFixed(2),
  codCollected: !!s.collection,
  deliveryNotes: (s.addressSnapshot as TAddressSnapshot).deliveryNotes ?? null,
});

/** Google Maps directions link (opens the courier's own navigation app; no integration). */
export const navigationUrl = (lat: string, lng: string) =>
  `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;

/**
 * Navigation through every stop still to visit, in order (ADR 027): Google Maps directions
 * from the phone's position with the stops as waypoints (at most 9 + the destination; the
 * rest follow once those are done).
 */
export const routeNavigationUrl = (stops: readonly { lat: string; lng: string }[]) => {
  if (stops.length === 0) return null;
  const next = stops.slice(0, 10);
  const destination = next[next.length - 1]!;
  const waypoints = next.slice(0, -1).map((s) => `${s.lat},${s.lng}`);
  return (
    `https://www.google.com/maps/dir/?api=1&travelmode=driving&destination=${destination.lat},${destination.lng}` +
    (waypoints.length ? `&waypoints=${waypoints.map(encodeURIComponent).join('%7C')}` : '')
  );
};

export const routeInclude = {
  kitchen: true,
  driver: { include: { customerProfile: true } },
  vehicle: true,
  stops: { orderBy: { sequence: 'asc' } },
} satisfies Prisma.DeliveryRouteInclude;

export type TRouteRow = Prisma.DeliveryRouteGetPayload<{ include: typeof routeInclude }>;

/** Routes with stops and their shipments (sequential queries: `db` may be a transaction). */
export const loadRoutes = async (
  db: TDb,
  where: Prisma.DeliveryRouteWhereInput,
): Promise<RouteDto[]> => {
  const routes = await db.deliveryRoute.findMany({
    where,
    include: routeInclude,
    orderBy: { code: 'asc' },
  });
  const stopIds = routes.flatMap((r) => r.stops.map((s) => s.id));
  const shipments = await db.deliveryBatch.findMany({
    where: { stopId: { in: stopIds } },
    include: shipmentInclude,
    orderBy: { createdAt: 'asc' },
  });
  return routes.map((r) => {
    const stops: StopDto[] = r.stops.map((stop) => {
      const own = shipments.filter((s) => s.stopId === stop.id);
      const start = Math.max(...own.map((s) => s.windowStartMinute), r.windowStartMinute);
      const end = Math.min(...own.map((s) => s.windowEndMinute), r.windowEndMinute);
      const lat = dec(stop.lat).toFixed(6);
      const lng = dec(stop.lng).toFixed(6);
      return {
        id: stop.id,
        sequence: stop.sequence,
        addressLabel: stop.addressLabel,
        lat,
        lng,
        etaAt: stop.etaAt?.toISOString() ?? null,
        windowLabel: windowLabel(start, end),
        windowBreach: stop.windowBreach,
        liveEtaAt: stop.liveEtaAt?.toISOString() ?? null,
        liveLate: stop.liveLate,
        status: stop.status,
        arrivedAt: stop.arrivedAt?.toISOString() ?? null,
        completedAt: stop.completedAt?.toISOString() ?? null,
        navigationUrl: navigationUrl(lat, lng),
        shipments: own.map(toStopShipment),
      };
    });
    const all = shipments.filter((s) => r.stops.some((st) => st.id === s.stopId));
    return {
      id: r.id,
      code: r.code,
      kitchenId: r.kitchenId,
      dispatchDate: fromDbDate(r.dispatchDate),
      windowLabel: windowLabel(r.windowStartMinute, r.windowEndMinute),
      status: r.status,
      driverUserId: r.driverUserId,
      driverName: r.driver ? (r.driver.customerProfile?.displayName ?? r.driver.email) : null,
      vehicleId: r.vehicleId,
      vehicleName: r.vehicle ? `${r.vehicle.name} (${r.vehicle.code})` : null,
      mapProvider: r.mapProvider,
      plannedDistanceKm: r.plannedDistanceKm ? dec(r.plannedDistanceKm).toFixed(1) : null,
      plannedDepartureAt: r.plannedDepartureAt?.toISOString() ?? null,
      startedAt: r.startedAt?.toISOString() ?? null,
      completedAt: r.completedAt?.toISOString() ?? null,
      stopCount: stops.length,
      shipmentCount: all.length,
      breachCount: stops.filter((s) => s.windowBreach).length,
      liveLateCount:
        r.status === 'IN_PROGRESS'
          ? stops.filter((s) => s.liveLate && (s.status === 'PENDING' || s.status === 'ARRIVED'))
              .length
          : 0,
      etaUpdatedAt: r.etaUpdatedAt?.toISOString() ?? null,
      liveEtaSource: r.liveEtaSource,
      projectedEndAt: r.projectedEndAt?.toISOString() ?? null,
      codTotal: all.reduce((acc, s) => acc.plus(dec(s.codAmount)), dec(0)).toFixed(2),
      kitchenLat: dec(r.kitchen.lat).toFixed(6),
      kitchenLng: dec(r.kitchen.lng).toFixed(6),
      navigationUrl: routeNavigationUrl(
        stops.filter((s) => s.status === 'PENDING' || s.status === 'ARRIVED'),
      ),
      stops,
    };
  });
};

/** Instant for a local minute of a dispatch date. */
export const atMinute = (date: Date, minute: number) =>
  localTimeToInstant(fromDbDate(date), minute);

/** Minutes after local midnight of the dispatch date (may exceed 1440 after midnight). */
export const minuteOn = (dispatchDate: Date, instant: Date) =>
  (instant.getTime() - atMinute(dispatchDate, 0).getTime()) / 60_000;

type TLiveRoute = {
  status: string;
  dispatchDate: Date;
  liveEtaSource: string | null;
  stops: { sequence: number; status: string }[];
};

/**
 * What a customer is told while their box is on the road (ADR 015): an arrival range around
 * the live estimate and how many deliveries come first. Null before departure or after.
 */
export const customerLiveEta = (
  route: TLiveRoute,
  stop: { sequence: number; status: string; liveEtaAt: Date | null },
  windowStart: number,
) => {
  if (route.status !== 'IN_PROGRESS' || !stop.liveEtaAt) return null;
  if (stop.status !== 'PENDING' && stop.status !== 'ARRIVED') return null;
  const stopsBefore = route.stops.filter(
    (s) => (s.status === 'PENDING' || s.status === 'ARRIVED') && s.sequence < stop.sequence,
  ).length;
  const r = etaRange(
    Math.round(minuteOn(route.dispatchDate, stop.liveEtaAt)),
    stopsBefore,
    windowStart,
    route.liveEtaSource === 'osrm',
  );
  return { label: windowLabel(r.from, r.to), stopsBefore };
};
