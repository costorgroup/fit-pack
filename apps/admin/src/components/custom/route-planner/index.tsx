'use client';

import { type TRoute, type TStop, unwrap } from '@fitpack/api-client';
import { formatLocalDate } from '@fitpack/contracts';
import {
  Alert,
  Badge,
  Button,
  Card,
  Checkbox,
  Input,
  Modal,
  Select,
  Skeleton,
  Switch,
  Table,
} from '@fitpack/ui-web';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/lib/api';
import { errorLines, errorMessage, formatRsd } from '@/lib/catalog';
import {
  clockTime,
  DELIVERY_KEYS,
  driverStatsLine,
  etaSourceLabel,
  LIVE_REFRESH_MS,
  ROUTE_STATUS_LABELS,
  routeTone,
  SHIPMENT_STATUS_LABELS,
  STOP_STATUS_LABELS,
  stopTone,
} from '@/lib/delivery';
import { localToday, plusDays } from '@/lib/kitchen';
import { useCan } from '@/lib/session';
import {
  SGrid,
  SMuted,
  SNum,
  SRow,
  SSectionHeader,
  SSectionTitle,
  SStack,
} from '../catalog-layout';
import { KitchenPicker } from '../kitchen-picker';
import { RouteLiveMap } from '../route-live-map';

/** Moves one customer (stop) to another driver's planned route; both are re-ordered. */
const MoveStopModal = ({
  stop,
  from,
  routes,
  onClose,
  onSaved,
}: {
  stop: TStop | null;
  from: TRoute;
  routes: TRoute[];
  onClose: () => void;
  onSaved: () => void;
}) => {
  const targets = routes.filter((r) => r.id !== from.id && r.status === 'PLANNED');
  const [toRouteId, setToRouteId] = useState('');
  const move = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/v1/admin/delivery-stops/{id}/move', {
          params: { path: { id: stop!.id } },
          body: { toRouteId },
        }),
      ),
    onSuccess: () => {
      onSaved();
      onClose();
      setToRouteId('');
    },
  });
  return (
    <Modal
      open={stop !== null}
      onClose={onClose}
      title="Prebaci kupca na drugog vozača"
      description={
        stop
          ? `${stop.addressLabel} · ${stop.shipments.map((b) => b.customer).join(', ')}`
          : undefined
      }
      actions={
        <>
          <Button variant="secondary" onClick={onClose}>
            Otkaži
          </Button>
          <Button onClick={() => move.mutate()} loading={move.isPending} disabled={!toRouteId}>
            Prebaci
          </Button>
        </>
      }
    >
      <SStack $gap={3}>
        {move.error && (
          <Alert tone="danger">
            {[errorMessage(move.error), ...errorLines(move.error)].join(' ')}
          </Alert>
        )}
        {targets.length === 0 ? (
          <SMuted>Nema druge rute za ovaj dan koja još nije krenula.</SMuted>
        ) : (
          <Select
            label="Nova ruta"
            placeholder="Izaberite rutu"
            value={toRouteId}
            onChange={(e) => setToRouteId(e.target.value)}
            options={targets.map((r) => ({
              value: r.id,
              label: `${r.driverName ?? 'Bez vozača'} · ${r.code} · ${r.windowLabel} · ${r.stopCount} stajališta`,
            }))}
            data-autofocus
          />
        )}
        <SMuted>
          Obe rute se odmah preračunavaju za najkraću vožnju. Ruta koja ostane bez stajališta se
          otkazuje. Nije moguće kada su kutije već utovarene.
        </SMuted>
      </SStack>
    </Modal>
  );
};

const RouteCard = ({
  route,
  routes,
  kitchenId,
  onSaved,
}: {
  route: TRoute;
  routes: TRoute[];
  kitchenId: string;
  onSaved: () => void;
}) => {
  const [moving, setMoving] = useState<TStop | null>(null);
  const can = useCan();
  const drivers = useQuery({
    queryKey: DELIVERY_KEYS.drivers(kitchenId),
    queryFn: () =>
      unwrap(api.GET('/v1/admin/kitchens/{id}/drivers', { params: { path: { id: kitchenId } } })),
  });
  const vehicles = useQuery({
    queryKey: DELIVERY_KEYS.vehicles(kitchenId),
    queryFn: () =>
      unwrap(api.GET('/v1/admin/kitchens/{id}/vehicles', { params: { path: { id: kitchenId } } })),
  });
  const [driverId, setDriverId] = useState(route.driverUserId ?? '');
  const [vehicleId, setVehicleId] = useState(route.vehicleId ?? '');
  const [reason, setReason] = useState('');
  const path = { params: { path: { id: route.id } } };
  const assign = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/v1/admin/routes/{id}/assign', {
          ...path,
          body: { driverUserId: driverId, vehicleId },
        }),
      ),
    onSuccess: onSaved,
  });
  const reorder = useMutation({
    mutationFn: (stopIds: string[]) =>
      unwrap(api.PUT('/v1/admin/routes/{id}/stops', { ...path, body: { stopIds } })),
    onSuccess: onSaved,
  });
  const cancel = useMutation({
    mutationFn: () =>
      unwrap(api.POST('/v1/admin/routes/{id}/cancel', { ...path, body: { reason } })),
    onSuccess: onSaved,
  });
  const reoptimize = useMutation({
    mutationFn: () => unwrap(api.POST('/v1/admin/routes/{id}/reoptimize', path)),
    onSuccess: onSaved,
  });
  const move = (index: number, delta: number) => {
    const ids = route.stops.map((s) => s.id);
    const [item] = ids.splice(index, 1);
    ids.splice(index + delta, 0, item!);
    reorder.mutate(ids);
  };
  const editable = route.status === 'PLANNED' && can('delivery.assign');
  const error = assign.error ?? reorder.error ?? cancel.error ?? reoptimize.error;
  const live = route.status === 'IN_PROGRESS';
  const canReoptimize =
    (route.status === 'PLANNED' || live) &&
    can('delivery.assign') &&
    route.stops.filter((s) => s.status === 'PENDING').length > 1;

  return (
    <Card as="article" padding="lg" aria-label={`Ruta ${route.code}`}>
      <SStack $gap={4}>
        <SSectionHeader>
          <div>
            <SSectionTitle as="h3">
              {route.code} · {route.windowLabel}
            </SSectionTitle>
            <p>
              <SNum>{route.stopCount}</SNum> stajališta · <SNum>{route.shipmentCount}</SNum> kutija
              {route.plannedDistanceKm && <> · ~{route.plannedDistanceKm} km</>}
              {route.plannedDepartureAt && (
                <> · polazak oko {clockTime(route.plannedDepartureAt)}</>
              )}
              {Number(route.codTotal) > 0 && <> · pouzeće {formatRsd(route.codTotal)}</>}
            </p>
            <p>
              {route.driverName ?? 'Bez vozača'} · {route.vehicleName ?? 'bez vozila'} · procena:{' '}
              {etaSourceLabel(route.mapProvider)}
            </p>
            {route.driverUserId && drivers.data && (
              <p>
                <SMuted>
                  {driverStatsLine(
                    drivers.data.find((d) => d.userId === route.driverUserId)?.stats ?? {
                      deliveries: 0,
                      avgMinutesPerDelivery: null,
                      avgTravelMinutes: null,
                      avgStopMinutes: null,
                      onTimePercent: null,
                    },
                  )}
                </SMuted>
              </p>
            )}
            {live && route.etaUpdatedAt && (
              <p>
                Uživo: ažurirano u {clockTime(route.etaUpdatedAt)} (
                {etaSourceLabel(route.liveEtaSource)})
                {route.projectedEndAt && <> · završetak oko {clockTime(route.projectedEndAt)}</>}
              </p>
            )}
          </div>
          <SRow>
            {route.liveLateCount > 0 && (
              <Badge tone="danger">! {route.liveLateCount} kasni uživo</Badge>
            )}
            {route.breachCount > 0 && <Badge tone="danger">{route.breachCount} van termina</Badge>}
            <Badge tone={routeTone(route.status)}>
              {ROUTE_STATUS_LABELS[route.status] ?? route.status}
            </Badge>
          </SRow>
        </SSectionHeader>
        {error && (
          <Alert tone="danger">{[errorMessage(error), ...errorLines(error)].join(' ')}</Alert>
        )}
        <RouteLiveMap
          routeId={route.id}
          audience="admin"
          kitchen={{ lat: Number(route.kitchenLat), lng: Number(route.kitchenLng) }}
          stops={route.stops.map((s) => ({
            id: s.id,
            sequence: s.sequence,
            lat: Number(s.lat),
            lng: Number(s.lng),
            label: s.addressLabel,
            tone:
              s.status === 'COMPLETED'
                ? 'done'
                : s.status === 'FAILED'
                  ? 'failed'
                  : route.stops.find((x) => x.status === 'PENDING' || x.status === 'ARRIVED')
                        ?.id === s.id && live
                    ? 'next'
                    : 'pending',
          }))}
        />
        <Table caption={`Stajališta rute ${route.code}`}>
          <thead>
            <tr>
              <th scope="col">#</th>
              <th scope="col">Adresa</th>
              <th scope="col">Kutije</th>
              <th scope="col">Procena</th>
              <th scope="col">Stanje</th>
              {editable && <th scope="col">Radnje</th>}
            </tr>
          </thead>
          <tbody>
            {route.stops.map((s, i) => (
              <tr key={s.id}>
                <td>
                  <SNum>{s.sequence}</SNum>
                </td>
                <td>{s.addressLabel}</td>
                <td>
                  {s.shipments.map((b) => (
                    <div key={b.id}>
                      {b.customer} <SMuted>· {SHIPMENT_STATUS_LABELS[b.status] ?? b.status}</SMuted>
                      {Number(b.codAmount) > 0 && <SMuted> · {formatRsd(b.codAmount)}</SMuted>}
                    </div>
                  ))}
                </td>
                <td>
                  <SNum>{clockTime(s.etaAt)}</SNum> <SMuted>({s.windowLabel})</SMuted>{' '}
                  {s.windowBreach && <Badge tone="danger">van termina</Badge>}
                  {live && s.liveEtaAt && s.status === 'PENDING' && (
                    <div>
                      <SMuted>uživo</SMuted> <SNum>{clockTime(s.liveEtaAt)}</SNum>{' '}
                      {s.liveLate && <Badge tone="danger">kasni</Badge>}
                    </div>
                  )}
                </td>
                <td>
                  <Badge tone={stopTone(s.status)}>
                    {STOP_STATUS_LABELS[s.status] ?? s.status}
                  </Badge>
                </td>
                {editable && (
                  <td>
                    <SRow>
                      <Button size="sm" variant="secondary" onClick={() => setMoving(s)}>
                        Drugi vozač
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        aria-label={`Pomeri stajalište ${s.sequence} gore`}
                        disabled={i === 0 || reorder.isPending}
                        onClick={() => move(i, -1)}
                      >
                        ↑
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        aria-label={`Pomeri stajalište ${s.sequence} dole`}
                        disabled={i === route.stops.length - 1 || reorder.isPending}
                        onClick={() => move(i, 1)}
                      >
                        ↓
                      </Button>
                    </SRow>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </Table>
        {canReoptimize && (
          <SRow>
            <Button
              variant="secondary"
              onClick={() => reoptimize.mutate()}
              loading={reoptimize.isPending}
            >
              {live ? 'Preračunaj redosled preostalih' : 'Preračunaj redosled'}
            </Button>
            {reoptimize.data && (
              <SMuted>
                {reoptimize.data.changed
                  ? 'Redosled je promenjen.'
                  : 'Postojeći redosled je već najbolji.'}
              </SMuted>
            )}
          </SRow>
        )}
        {editable && (
          <SGrid $min={200}>
            <Select
              label="Vozač"
              placeholder="Izaberite vozača"
              value={driverId}
              onChange={(e) => setDriverId(e.target.value)}
              options={(drivers.data ?? []).map((d) => ({
                value: d.userId,
                label: `${d.name}${d.isActive ? '' : ' (neaktivan)'} · ${driverStatsLine(d.stats)}`,
                disabled: !d.isActive,
              }))}
            />
            <Select
              label="Vozilo"
              placeholder="Izaberite vozilo"
              value={vehicleId}
              onChange={(e) => setVehicleId(e.target.value)}
              options={(vehicles.data ?? [])
                .filter((v) => v.isActive)
                .map((v) => ({
                  value: v.id,
                  label: `${v.name} · ${v.capacityParcels} kutija${v.refrigerated ? ` · ≤ ${v.maxTempC} °C` : ' · bez hlađenja'}`,
                }))}
            />
            <Button
              onClick={() => assign.mutate()}
              loading={assign.isPending}
              disabled={!driverId || !vehicleId}
            >
              Dodeli
            </Button>
          </SGrid>
        )}
        {editable && (
          <SRow>
            <Input
              label="Razlog otkazivanja"
              hideLabel
              placeholder="Razlog otkazivanja rute"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
            <Button
              variant="danger-soft"
              onClick={() => cancel.mutate()}
              loading={cancel.isPending}
              disabled={reason.trim().length < 3}
            >
              Otkaži rutu
            </Button>
          </SRow>
        )}
      </SStack>
      <MoveStopModal
        stop={moving}
        from={route}
        routes={routes}
        onClose={() => setMoving(null)}
        onSaved={onSaved}
      />
    </Card>
  );
};

/** Route planning and assignment (spec §11.4, §15.6). */
export const RoutePlanner = () => {
  const can = useCan();
  const queryClient = useQueryClient();
  const [kitchenId, setKitchenId] = useState<string | null>(null);
  const [date, setDate] = useState(() => plusDays(localToday(), 1));
  const [maxStops, setMaxStops] = useState('20');
  const [combineWindows, setCombineWindows] = useState(false);
  const [readyOnly, setReadyOnly] = useState(false);
  const [driverIds, setDriverIds] = useState<string[]>([]);
  const drivers = useQuery({
    queryKey: DELIVERY_KEYS.drivers(kitchenId),
    queryFn: () =>
      unwrap(api.GET('/v1/admin/kitchens/{id}/drivers', { params: { path: { id: kitchenId! } } })),
    enabled: !!kitchenId,
  });
  const activeDrivers = (drivers.data ?? []).filter((d) => d.isActive);
  const valid = /^\d{4}-\d{2}-\d{2}$/.test(date);
  const key = DELIVERY_KEYS.routes(kitchenId, date);
  const routes = useQuery({
    queryKey: key,
    queryFn: () =>
      unwrap(
        api.GET('/v1/admin/kitchens/{id}/routes', {
          params: { path: { id: kitchenId! }, query: { date } },
        }),
      ),
    enabled: !!kitchenId && valid,
    refetchInterval: (q) =>
      q.state.data?.some((r) => r.status === 'IN_PROGRESS') ? LIVE_REFRESH_MS : false,
  });
  const plan = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/v1/admin/routes/plan', {
          body: {
            kitchenId: kitchenId!,
            date,
            maxStops: Number(maxStops) || 20,
            combineWindows,
            readyOnly,
            driverUserIds: driverIds,
          },
        }),
      ),
    onSuccess: (data) => {
      queryClient.setQueryData(key, data);
      void queryClient.invalidateQueries({ queryKey: ['admin', 'shipments'] });
    },
  });
  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: key });
    void queryClient.invalidateQueries({ queryKey: ['admin', 'shipments'] });
  };

  return (
    <SStack>
      <SRow>
        <KitchenPicker value={kitchenId} onChange={setKitchenId} />
        <Input
          label="Datum otpreme"
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
        />
      </SRow>
      {can('delivery.assign') && kitchenId && (
        <Card as="section" padding="lg" aria-labelledby="plan">
          <SSectionHeader>
            <div>
              <SSectionTitle id="plan">
                Nove rute za {valid ? formatLocalDate(date) : '—'}
              </SSectionTitle>
              <p>
                Izaberite vozače koji rade tog dana: adrese se dele tako da svaki vozač dobije svoj
                kraj grada i da ukupna vožnja bude što kraća, a redosled poštuje termine kupaca.
                Kupca kasnije možete prebaciti na drugog vozača; obe rute se tada preračunaju.
              </p>
            </div>
          </SSectionHeader>
          <SStack $gap={4}>
            <SRow>
              <Input
                label="Najviše stajališta po ruti"
                inputMode="numeric"
                value={maxStops}
                onChange={(e) => setMaxStops(e.target.value.replace(/\D/g, '').slice(0, 2))}
              />
              <Button onClick={() => plan.mutate()} loading={plan.isPending} disabled={!valid}>
                Napravi rute
              </Button>
            </SRow>
            <fieldset>
              <legend>
                <SMuted>Vozači tog dana ({driverIds.length} izabrano)</SMuted>
              </legend>
              <SStack $gap={3}>
                {activeDrivers.length === 0 && (
                  <SMuted>Nema aktivnih vozača (Vozači i gotovina → aktiviraj).</SMuted>
                )}
                {activeDrivers.map((d) => (
                  <Checkbox
                    key={d.userId}
                    label={`${d.name} — ${driverStatsLine(d.stats)}`}
                    checked={driverIds.includes(d.userId)}
                    onChange={(e) =>
                      setDriverIds((ids) =>
                        e.target.checked ? [...ids, d.userId] : ids.filter((x) => x !== d.userId),
                      )
                    }
                  />
                ))}
                {driverIds.length === 0 && activeDrivers.length > 0 && (
                  <SMuted>Bez izbora rute se prave bez vozača, pa ih dodeljujete ručno.</SMuted>
                )}
              </SStack>
            </fieldset>
            <Switch
              label="Spoji preklapajuće termine"
              description="Npr. 18–20 i 19–21 u istom vozilu: manje vozila, redosled po terminima."
              checked={combineWindows}
              onChange={(e) => setCombineWindows(e.target.checked)}
            />
            <Switch
              label="Samo spremne kutije"
              description="Samo kutije proverene na pakovanju; one koje se još pakuju idu u sledeće planiranje."
              checked={readyOnly}
              onChange={(e) => setReadyOnly(e.target.checked)}
            />
            {plan.error && <Alert tone="danger">{errorMessage(plan.error)}</Alert>}
          </SStack>
        </Card>
      )}
      {routes.isPending && kitchenId && <Skeleton height={240} />}
      {routes.error && <Alert tone="danger">{errorMessage(routes.error)}</Alert>}
      {routes.data?.length === 0 && <SMuted>Nema ruta za ovaj datum.</SMuted>}
      {routes.data?.map((r) => (
        <RouteCard
          key={`${r.id}-${r.driverUserId}-${r.vehicleId}`}
          route={r}
          routes={routes.data ?? []}
          kitchenId={kitchenId!}
          onSaved={refresh}
        />
      ))}
    </SStack>
  );
};
