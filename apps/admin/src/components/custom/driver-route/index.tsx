'use client';

import { type TRoute, type TStop, unwrap } from '@fitpack/api-client';
import { formatLocalDate } from '@fitpack/contracts';
import {
  Alert,
  Badge,
  Button,
  ButtonLink,
  Card,
  Input,
  Modal,
  Select,
  Skeleton,
} from '@fitpack/ui-web';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { type FormEvent, useRef, useState } from 'react';
import { api } from '@/lib/api';
import { errorLines, errorMessage, formatRsd, toDecimal } from '@/lib/catalog';
import {
  clockTime,
  DELIVERY_KEYS,
  minutesText,
  etaSourceLabel,
  EXCEPTION_LABELS,
  LIVE_REFRESH_MS,
  FAIL_REASONS,
  ROUTE_STATUS_LABELS,
  routeTone,
  STOP_STATUS_LABELS,
  stopTone,
} from '@/lib/delivery';
import { localToday } from '@/lib/kitchen';
import { SMuted, SNum, SRow, SSectionHeader, SSectionTitle, SStack } from '../catalog-layout';
import { ConfirmDialog } from '../confirm-dialog';
import { RouteLiveMap } from '../route-live-map';
import { LOCATION_MESSAGES, useDeviceLocation } from './location';
import {
  SActions,
  SBox,
  SCash,
  SMapActions,
  SNavLink,
  SStatGrid,
  SStopCard,
  SStops,
} from './styles';

type TSave = (route: TRoute) => void;

const errorText = (error: unknown) => [errorMessage(error), ...errorLines(error)].join(' ');

/** Loading: scan every meal into the van, then record cargo temperature and leave. */
const Loading = ({ route, onSaved }: { route: TRoute; onSaved: TSave }) => {
  const [code, setCode] = useState('');
  const [temperature, setTemperature] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const path = { params: { path: { id: route.id } } };
  const pickup = useMutation({
    mutationFn: (value: string) =>
      unwrap(api.POST('/v1/driver/routes/{id}/pickup', { ...path, body: { code: value } })),
    onSuccess: (r) => {
      setCode('');
      onSaved(r);
    },
    onSettled: () => input.current?.focus({ preventScroll: true }),
  });
  const start = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/v1/driver/routes/{id}/start', {
          ...path,
          body: { temperatureC: toDecimal(temperature) ?? '' },
        }),
      ),
    onSuccess: onSaved,
  });
  const boxes = route.stops.flatMap((s) => s.shipments);
  const loaded = boxes.filter((b) => b.unitCount > 0 && b.loadedCount >= b.unitCount).length;
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (code.trim()) pickup.mutate(code.trim().toUpperCase());
  };
  return (
    <SStack $gap={4}>
      <form onSubmit={submit}>
        <SStack $gap={3}>
          <Input
            ref={input}
            label="Skenirajte obrok sa etikete"
            placeholder="U…"
            autoComplete="off"
            value={code}
            onChange={(e) => setCode(e.target.value)}
          />
          <Button type="submit" fullWidth loading={pickup.isPending} disabled={!code.trim()}>
            Utovari
          </Button>
        </SStack>
      </form>
      {pickup.error && (
        <Alert tone="danger">
          <strong>Ne utovarujte ovaj obrok.</strong> {errorText(pickup.error)}
        </Alert>
      )}
      <SMuted>
        Utovareno kutija: <SNum>{loaded}</SNum> od <SNum>{boxes.length}</SNum>
      </SMuted>
      {route.stops.map((s) => (
        <SBox key={s.id}>
          <strong>
            {s.sequence}. {s.addressLabel}
          </strong>
          {s.shipments.map((b) => (
            <SRow key={b.id}>
              <span>{b.customer}</span>
              <Badge tone={b.loadedCount >= b.unitCount && b.unitCount > 0 ? 'success' : 'neutral'}>
                {b.loadedCount}/{b.unitCount}
              </Badge>
            </SRow>
          ))}
          <StopFailure stop={s} preStart onSaved={onSaved} />
        </SBox>
      ))}
      <Input
        label="Temperatura u vozilu (°C)"
        inputMode="decimal"
        value={temperature}
        onChange={(e) => setTemperature(e.target.value)}
      />
      {start.error && <Alert tone="danger">{errorText(start.error)}</Alert>}
      <Button
        fullWidth
        onClick={() => start.mutate()}
        loading={start.isPending}
        disabled={!temperature}
      >
        Kreni na rutu
      </Button>
    </SStack>
  );
};

/**
 * "Nije dostavljeno" (ADR 027): reason (required) and an optional note in a dialog, then a
 * second confirmation, since the food goes back to the kitchen and the customer is notified.
 */
const StopFailure = ({
  stop,
  preStart,
  onSaved,
}: {
  stop: TStop;
  preStart?: boolean;
  onSaved: TSave;
}) => {
  const [step, setStep] = useState<'closed' | 'reason' | 'confirm'>('closed');
  const [type, setType] = useState(preStart ? 'MISSING_PACKAGE' : 'CUSTOMER_ABSENT');
  const [note, setNote] = useState('');
  const close = () => {
    setStep('closed');
    fail.reset();
  };
  const fail = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/v1/driver/stops/{id}/fail', {
          params: { path: { id: stop.id } },
          body: { type: type as 'OTHER', note: note.trim() || undefined },
        }),
      ),
    onSuccess: (r) => {
      setStep('closed');
      setNote('');
      onSaved(r);
    },
  });
  if (!['PENDING', 'ARRIVED'].includes(stop.status)) return null;
  const reasons = preStart ? ['MISSING_PACKAGE', 'DAMAGED'] : FAIL_REASONS;
  const reasonLabel = EXCEPTION_LABELS[type] ?? type;
  return (
    <>
      <Button variant={preStart ? 'ghost' : 'outline'} size="sm" onClick={() => setStep('reason')}>
        {preStart ? 'Kutija nedostaje ili je oštećena' : 'Nije dostavljeno'}
      </Button>
      <Modal
        open={step === 'reason'}
        onClose={close}
        title={preStart ? 'Kutija nedostaje ili je oštećena' : 'Nije dostavljeno'}
        description={`${stop.sequence}. ${stop.addressLabel}`}
        actions={
          <>
            <Button variant="secondary" onClick={close}>
              Otkaži
            </Button>
            <Button variant="danger" onClick={() => setStep('confirm')}>
              Dalje
            </Button>
          </>
        }
      >
        <SStack $gap={3}>
          <Select
            label="Razlog"
            value={type}
            onChange={(e) => setType(e.target.value)}
            options={reasons.map((r) => ({ value: r, label: EXCEPTION_LABELS[r] ?? r }))}
            data-autofocus
          />
          <Input
            label="Komentar (nije obavezno)"
            value={note}
            maxLength={500}
            onChange={(e) => setNote(e.target.value)}
          />
        </SStack>
      </Modal>
      <ConfirmDialog
        open={step === 'confirm'}
        onClose={() => setStep('reason')}
        title="Da li ste sigurni da dostava nije uspela?"
        description={`${stop.addressLabel} · razlog: ${reasonLabel}${
          note.trim() ? ` · „${note.trim()}“` : ''
        }. Hrana se vraća u kuhinju, a podrška obaveštava kupca. Ovo se ne može poništiti.`}
        confirmLabel="Da, nije dostavljeno"
        onConfirm={() => fail.mutate()}
        pending={fail.isPending}
        error={fail.error ? errorText(fail.error) : null}
      />
    </>
  );
};

/** One stop during the route: navigate, arrive, collect cash exactly, hand over or fail. */
const StopPanel = ({
  stop,
  current,
  onSaved,
}: {
  stop: TStop;
  current: boolean;
  onSaved: TSave;
}) => {
  const path = { params: { path: { id: stop.id } } };
  const arrive = useMutation({
    mutationFn: () => unwrap(api.POST('/v1/driver/stops/{id}/arrive', path)),
    onSuccess: onSaved,
  });
  const [confirming, setConfirming] = useState(false);
  const deliver = useMutation({
    mutationFn: () => unwrap(api.POST('/v1/driver/stops/{id}/deliver', path)),
    onSuccess: (r) => {
      setConfirming(false);
      onSaved(r);
    },
  });
  const collect = useMutation({
    mutationFn: (input: { shipmentId: string; amount: string }) =>
      unwrap(api.POST('/v1/driver/stops/{id}/cod-collect', { ...path, body: input })),
    onSuccess: onSaved,
  });
  const done = ['COMPLETED', 'FAILED'].includes(stop.status);
  const owed = stop.shipments.filter(
    (b) => Number(b.codAmount) > 0 && !b.codCollected && b.status === 'OUT_FOR_DELIVERY',
  );
  const error = arrive.error ?? collect.error;
  return (
    <SStopCard $current={current && !done} aria-label={`Stajalište ${stop.sequence}`}>
      <SRow>
        <h3>
          {stop.sequence}. {stop.addressLabel}
        </h3>
        <Badge tone={stopTone(stop.status)}>{STOP_STATUS_LABELS[stop.status] ?? stop.status}</Badge>
      </SRow>
      <SMuted>
        Termin {stop.windowLabel} ·{' '}
        {stop.liveEtaAt && !done
          ? `stižete oko ${clockTime(stop.liveEtaAt)}`
          : `procena ${clockTime(stop.etaAt)}`}
      </SMuted>
      {!done && (stop.liveLate || (!stop.liveEtaAt && stop.windowBreach)) && (
        <Alert tone="warning">
          Procena je posle termina {stop.windowLabel} — javite dispečeru; podrška obaveštava kupca.
        </Alert>
      )}
      {!done && (
        <SNavLink href={stop.navigationUrl} target="_blank" rel="noreferrer">
          Otvori navigaciju ↗
        </SNavLink>
      )}
      {stop.shipments.map((b) => (
        <SBox key={b.id}>
          <strong>
            {b.customer} · {b.orderNumber}
          </strong>
          <span>
            {b.unitCount} obroka · za {b.consumptionDates.map((d) => formatLocalDate(d)).join(', ')}
          </span>
          {b.deliveryNotes && <SMuted>Napomena: {b.deliveryNotes}</SMuted>}
          {Number(b.codAmount) > 0 &&
            (b.codCollected ? (
              <Badge tone="success">Naplaćeno {formatRsd(b.codAmount)}</Badge>
            ) : (
              <SCash>Naplatiti: {formatRsd(b.codAmount)}</SCash>
            ))}
        </SBox>
      ))}
      {error && <Alert tone="danger">{errorText(error)}</Alert>}
      {!done && (
        <SActions>
          {stop.status === 'PENDING' && (
            <Button variant="outline" onClick={() => arrive.mutate()} loading={arrive.isPending}>
              Stigao sam
            </Button>
          )}
          {owed.map((b) => (
            <Button
              key={b.id}
              variant="secondary"
              onClick={() => collect.mutate({ shipmentId: b.id, amount: b.codAmount })}
              loading={collect.isPending && collect.variables?.shipmentId === b.id}
            >
              Primio {formatRsd(b.codAmount)} od {b.customer}
            </Button>
          ))}
          <Button onClick={() => setConfirming(true)} disabled={owed.length > 0}>
            Dostavljeno
          </Button>
          <StopFailure stop={stop} onSaved={onSaved} />
        </SActions>
      )}
      <ConfirmDialog
        open={confirming}
        onClose={() => {
          setConfirming(false);
          deliver.reset();
        }}
        title="Da li ste sigurni da je dostavljeno?"
        description={`${stop.addressLabel} · ${stop.shipments
          .map((b) => `${b.customer} (${b.unitCount} obroka)`)
          .join(', ')}. Kupac dobija obaveštenje da je hrana predata.`}
        confirmLabel="Da, predato"
        confirmVariant="primary"
        onConfirm={() => deliver.mutate()}
        pending={deliver.isPending}
        error={deliver.error ? errorText(deliver.error) : null}
      />
    </SStopCard>
  );
};

/** Best order for the stops still to visit, from where the driver is now (ADR 015). */
const Reoptimize = ({ route, onSaved }: { route: TRoute; onSaved: TSave }) => {
  const reoptimize = useMutation({
    mutationFn: () =>
      unwrap(api.POST('/v1/driver/routes/{id}/reoptimize', { params: { path: { id: route.id } } })),
    onSuccess: (r) => onSaved(r.route),
  });
  if (route.stops.filter((s) => s.status === 'PENDING').length < 2) return null;
  return (
    <SStack $gap={3}>
      <Button
        variant="outline"
        fullWidth
        onClick={() => reoptimize.mutate()}
        loading={reoptimize.isPending}
      >
        Preračunaj redosled preostalih
      </Button>
      {reoptimize.data && (
        <SMuted>
          {reoptimize.data.changed
            ? 'Redosled je promenjen — pratite novi broj stajališta.'
            : 'Trenutni redosled je već najbolji.'}
        </SMuted>
      )}
      {reoptimize.error && <Alert tone="danger">{errorText(reoptimize.error)}</Alert>}
    </SStack>
  );
};

/** The driver's day (spec §11.4): assigned routes, loading, stops and outcomes. */
export const DriverRoute = () => {
  const queryClient = useQueryClient();
  const [date, setDate] = useState(localToday);
  const [selected, setSelected] = useState<string | null>(null);
  const key = DELIVERY_KEYS.driverToday(date);
  const today = useQuery({
    queryKey: key,
    queryFn: () => unwrap(api.GET('/v1/driver/today', { params: { query: { date } } })),
    enabled: /^\d{4}-\d{2}-\d{2}$/.test(date),
    refetchInterval: (q) =>
      q.state.data?.routes.some((r) => r.status === 'IN_PROGRESS') ? LIVE_REFRESH_MS : false,
  });
  const routes = today.data?.routes ?? [];
  const route =
    routes.find((r) => r.id === selected) ??
    routes.find((r) => r.status !== 'COMPLETED') ??
    routes[0];
  const onSaved: TSave = (r) =>
    queryClient.setQueryData(key, (old: typeof today.data) =>
      old ? { ...old, routes: old.routes.map((x) => (x.id === r.id ? r : x)) } : old,
    );
  const current = route?.stops.find((s) => ['PENDING', 'ARRIVED'].includes(s.status));
  const stats = today.data?.stats;
  const location = useDeviceLocation();
  const [focusMe, setFocusMe] = useState(0);
  const home = today.data?.home;
  const mapCenter = route
    ? { lat: Number(route.kitchenLat), lng: Number(route.kitchenLng) }
    : home
      ? { lat: home.lat, lng: home.lng }
      : null;

  return (
    <SStack $gap={4}>
      <Input label="Dan" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
      {today.isPending && <Skeleton height={200} />}
      {today.error && <Alert tone="danger">{errorMessage(today.error)}</Alert>}
      {today.data && (
        <Card as="section" padding="md" aria-labelledby="map">
          <SStack $gap={3}>
            <SSectionTitle id="map">Mapa</SSectionTitle>
            {routes.length === 0 && (
              <Alert tone="info">
                Za ovaj dan nemate dodeljenu rutu. Kada vam dispečer dodeli rutu, ovde vidite sva
                stajališta i put od kuhinje.
              </Alert>
            )}
            {mapCenter ? (
              <RouteLiveMap
                routeId={route?.id ?? null}
                audience="driver"
                kitchen={mapCenter}
                stops={
                  route?.stops.map((s) => ({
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
                          : s.id === current?.id
                            ? 'next'
                            : 'pending',
                  })) ?? []
                }
                me={location.me}
                focusMe={focusMe}
              />
            ) : (
              <SMuted>
                Mapa nije dostupna: nalog vozača još nije aktiviran ni u jednom gradu.
              </SMuted>
            )}
            {LOCATION_MESSAGES[location.status] && (
              <SMuted role="status">{LOCATION_MESSAGES[location.status]}</SMuted>
            )}
            <SMapActions>
              <Button
                variant="outline"
                onClick={() => {
                  location.start();
                  setFocusMe((n) => n + 1);
                }}
              >
                Moja lokacija
              </Button>
              {route?.navigationUrl && route.status !== 'COMPLETED' && (
                <ButtonLink href={route.navigationUrl} target="_blank" rel="noreferrer">
                  Navigacija kroz celu rutu ↗
                </ButtonLink>
              )}
            </SMapActions>
          </SStack>
        </Card>
      )}
      {routes.length > 1 && (
        <SRow>
          {routes.map((r) => (
            <Button
              key={r.id}
              size="sm"
              variant={r.id === route?.id ? 'secondary' : 'ghost'}
              onClick={() => setSelected(r.id)}
            >
              {r.code} · {r.windowLabel}
            </Button>
          ))}
        </SRow>
      )}
      {route && (
        <Card as="section" padding="md" aria-labelledby="route">
          <SStack $gap={4}>
            <SSectionHeader>
              <div>
                <SSectionTitle id="route">
                  {route.code} · {route.windowLabel}
                </SSectionTitle>
                <p>
                  {route.stopCount} stajališta · {route.shipmentCount} kutija ·{' '}
                  {route.vehicleName ?? 'bez vozila'}
                  {Number(route.codTotal) > 0 && <> · pouzeće {formatRsd(route.codTotal)}</>}
                </p>
                {route.status === 'IN_PROGRESS' && route.projectedEndAt && (
                  <p>
                    Završetak oko {clockTime(route.projectedEndAt)} · procene:{' '}
                    {etaSourceLabel(route.liveEtaSource)}
                  </p>
                )}
              </div>
              <Badge tone={routeTone(route.status)}>
                {ROUTE_STATUS_LABELS[route.status] ?? route.status}
              </Badge>
            </SSectionHeader>
            {route.status === 'PLANNED' && <Loading route={route} onSaved={onSaved} />}
            {route.status === 'IN_PROGRESS' && <Reoptimize route={route} onSaved={onSaved} />}
            {route.status !== 'PLANNED' && (
              <SStops>
                {route.stops.map((s) => (
                  <StopPanel key={s.id} stop={s} current={s.id === current?.id} onSaved={onSaved} />
                ))}
              </SStops>
            )}
            {route.status === 'COMPLETED' && (
              <ButtonLink href="/driver/cash-reconciliation" fullWidth>
                Predaj gotovinu
              </ButtonLink>
            )}
          </SStack>
        </Card>
      )}
      {stats && (
        <Card as="section" padding="md" aria-labelledby="my-stats">
          <SStack $gap={3}>
            <SSectionTitle id="my-stats">
              Moj prosek (poslednjih {stats.periodDays} dana)
            </SSectionTitle>
            <SStatGrid>
              <div>
                <SNum>{minutesText(stats.avgMinutesPerDelivery)}</SNum>
                <SMuted>po dostavi</SMuted>
              </div>
              <div>
                <SNum>{minutesText(stats.avgTravelMinutes)}</SNum>
                <SMuted>vožnja do adrese</SMuted>
              </div>
              <div>
                <SNum>{minutesText(stats.avgStopMinutes)}</SNum>
                <SMuted>na adresi</SMuted>
              </div>
              <div>
                <SNum>{stats.onTimePercent === null ? '—' : `${stats.onTimePercent} %`}</SNum>
                <SMuted>na vreme · {stats.deliveries} dostava</SMuted>
              </div>
            </SStatGrid>
          </SStack>
        </Card>
      )}
    </SStack>
  );
};
