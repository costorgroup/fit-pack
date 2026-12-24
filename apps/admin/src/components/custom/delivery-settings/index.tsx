'use client';

import {
  type TDeliveryModeSetting,
  type TDeliveryPeriod,
  type TDeliverySettings,
  type TDeliveryWindow,
  unwrap,
} from '@fitpack/api-client';
import {
  OFFERED_DELIVERY_MODES,
  type TDeliveryMode,
  type TOfferedDeliveryMode,
} from '@fitpack/contracts';
import {
  Alert,
  Badge,
  Button,
  Checkbox,
  Chip,
  Input,
  Select,
  Skeleton,
  Switch,
  Table,
  Textarea,
} from '@fitpack/ui-web';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/catalog';
import { DELIVERY_MODE_LABELS, fromMinutes, PLAN_KEYS, toMinutes, WEEKDAYS } from '@/lib/plans';
import { useCan } from '@/lib/session';
import { SGrid, SMuted, SRow, SStack } from '../catalog-layout';
import { FormModal } from '../form-modal';
import { PageAction } from '../page-action';

const ModeForm = ({
  areaId,
  mode,
  onSaved,
  onCancel,
}: {
  areaId: string;
  mode: TDeliveryModeSetting;
  onCancel: () => void;
  onSaved: (s: TDeliverySettings) => void;
}) => {
  const [form, setForm] = useState({
    isEnabled: mode.isEnabled,
    minHoldingHours: String(mode.minHoldingHours || ''),
    orderLeadHours: String(mode.orderLeadHours || ''),
    description: mode.description,
    storageNote: mode.storageNote,
  });
  const save = useMutation({
    mutationFn: () =>
      unwrap(
        api.PUT('/v1/admin/service-areas/{id}/delivery-modes/{mode}', {
          params: { path: { id: areaId, mode: mode.mode as TDeliveryMode } },
          body: {
            ...form,
            minHoldingHours: Number(form.minHoldingHours),
            orderLeadHours: Number(form.orderLeadHours),
          },
        }),
      ),
    onSuccess: onSaved,
  });
  return (
    <FormModal
      title={mode.label}
      onClose={onCancel}
      onSubmit={() => save.mutate()}
      submitting={save.isPending}
      error={save.error}
    >
      <Switch
        label="Nudi se kupcima"
        checked={form.isEnabled}
        onChange={(e) => setForm({ ...form, isEnabled: e.target.checked })}
      />
      <SGrid $min={160}>
        <Input
          label="Min. potvrđeni rok obroka"
          endAdornment="h"
          inputMode="numeric"
          value={form.minHoldingHours}
          onChange={(e) => setForm({ ...form, minHoldingHours: e.target.value.replace(/\D/g, '') })}
        />
        <Input
          label="Vreme pripreme do prvog dana"
          endAdornment="h"
          inputMode="numeric"
          value={form.orderLeadHours}
          onChange={(e) => setForm({ ...form, orderLeadHours: e.target.value.replace(/\D/g, '') })}
        />
      </SGrid>
      <Textarea
        label="Opis za kupce"
        maxLength={500}
        value={form.description}
        onChange={(e) => setForm({ ...form, description: e.target.value })}
      />
      <Textarea
        label="Čuvanje (napomena za kupce)"
        maxLength={500}
        value={form.storageNote}
        onChange={(e) => setForm({ ...form, storageNote: e.target.value })}
      />
    </FormModal>
  );
};

const WindowForm = ({
  periods,
  initial,
  onSaved,
  onCancel,
}: {
  periods: TDeliveryPeriod[];
  initial: (TDeliveryWindow & { periodId: string }) | null;
  onSaved: (s: TDeliverySettings) => void;
  onCancel: () => void;
}) => {
  const [form, setForm] = useState({
    deliveryPeriodId: initial?.periodId ?? periods[0]?.id ?? '',
    start: fromMinutes(initial?.startMinute ?? 18 * 60),
    end: fromMinutes(initial?.endMinute ?? 20 * 60),
    dayOffset: String(initial?.dayOffset ?? 0),
    weekdays: initial?.weekdays ?? [1, 2, 3, 4, 5, 6, 7],
    maxStops: String(initial?.maxStops ?? 40),
    isActive: initial?.isActive ?? true,
  });
  const save = useMutation({
    mutationFn: () => {
      const body = {
        deliveryPeriodId: form.deliveryPeriodId,
        startMinute: toMinutes(form.start),
        endMinute: toMinutes(form.end),
        dayOffset: Number(form.dayOffset) as 0 | -1,
        weekdays: form.weekdays,
        maxStops: Number(form.maxStops),
        isActive: form.isActive,
      };
      return unwrap(
        initial
          ? api.PUT('/v1/admin/delivery-windows/{id}', {
              params: { path: { id: initial.id } },
              body,
            })
          : api.POST('/v1/admin/delivery-windows', { body }),
      );
    },
    onSuccess: onSaved,
  });
  return (
    <FormModal
      title={initial ? 'Termin' : 'Novi termin'}
      onClose={onCancel}
      onSubmit={() => save.mutate()}
      submitLabel="Sačuvaj termin"
      submitting={save.isPending}
      submitDisabled={!form.deliveryPeriodId || form.weekdays.length === 0}
      error={save.error}
    >
      <SGrid $min={160}>
        <Select
          label="Period"
          value={form.deliveryPeriodId}
          onChange={(e) => setForm({ ...form, deliveryPeriodId: e.target.value })}
          options={periods.map((p) => ({
            value: p.id,
            label: `${p.name} (${DELIVERY_MODE_LABELS[p.mode as TDeliveryMode]})`,
          }))}
        />
        <Input
          label="Od"
          type="time"
          value={form.start}
          onChange={(e) => setForm({ ...form, start: e.target.value })}
        />
        <Input
          label="Do"
          type="time"
          value={form.end}
          onChange={(e) => setForm({ ...form, end: e.target.value })}
          hint="Uobičajeno 2 sata"
        />
        <Select
          label="Dan dostave"
          value={form.dayOffset}
          onChange={(e) => setForm({ ...form, dayOffset: e.target.value })}
          options={[
            { value: '0', label: 'Na dan obroka' },
            { value: '-1', label: 'Veče pre' },
          ]}
        />
        <Input
          label="Najviše stajališta"
          inputMode="numeric"
          value={form.maxStops}
          onChange={(e) => setForm({ ...form, maxStops: e.target.value.replace(/\D/g, '') })}
        />
      </SGrid>
      <SRow role="group" aria-label="Dani dostave">
        {WEEKDAYS.map((d) => (
          <Chip
            key={d.value}
            type="button"
            selected={form.weekdays.includes(d.value)}
            onSelectedChange={(on) =>
              setForm({
                ...form,
                weekdays: on
                  ? [...form.weekdays, d.value].sort((a, b) => a - b)
                  : form.weekdays.filter((w) => w !== d.value),
              })
            }
          >
            {d.label}
          </Chip>
        ))}
      </SRow>
      <SRow>
        <Checkbox
          label="Aktivan"
          checked={form.isActive}
          onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
        />
      </SRow>
    </FormModal>
  );
};

const PeriodForm = ({
  areaId,
  initial,
  onSaved,
  onCancel,
}: {
  areaId: string;
  initial: TDeliveryPeriod | null;
  onSaved: (s: TDeliverySettings) => void;
  onCancel: () => void;
}) => {
  const slots = useQuery({
    queryKey: PLAN_KEYS.mealSlots,
    queryFn: () => unwrap(api.GET('/v1/public/meal-slots')),
  });
  const [form, setForm] = useState({
    mode: (initial?.mode === 'EVERY_TWO_DAYS' ? 'EVERY_TWO_DAYS' : 'DAILY') as TOfferedDeliveryMode,
    code: initial?.code ?? '',
    name: initial?.name ?? '',
    sortOrder: String(initial?.sortOrder ?? 10),
    slotIds: initial?.slotIds ?? [],
  });
  const save = useMutation({
    mutationFn: () => {
      const body = { ...form, sortOrder: Number(form.sortOrder) || 0 };
      return unwrap(
        initial
          ? api.PUT('/v1/admin/service-areas/{id}/delivery-periods/{periodId}', {
              params: { path: { id: areaId, periodId: initial.id } },
              body,
            })
          : api.POST('/v1/admin/service-areas/{id}/delivery-periods', {
              params: { path: { id: areaId } },
              body,
            }),
      );
    },
    onSuccess: onSaved,
  });
  return (
    <FormModal
      title={initial ? `Period „${initial.name}“` : 'Novi period'}
      onClose={onCancel}
      onSubmit={() => save.mutate()}
      submitLabel="Sačuvaj period"
      submitting={save.isPending}
      submitDisabled={form.slotIds.length === 0}
      error={save.error}
    >
      <SGrid $min={160}>
        <Select
          label="Način dostave"
          value={form.mode}
          disabled={!!initial}
          onChange={(e) => setForm({ ...form, mode: e.target.value as TOfferedDeliveryMode })}
          options={OFFERED_DELIVERY_MODES.map((m) => ({
            value: m,
            label: DELIVERY_MODE_LABELS[m],
          }))}
        />
        <Input
          label="Šifra"
          value={form.code}
          onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
        />
        <Input
          label="Naziv"
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
        />
        <Input
          label="Redosled"
          inputMode="numeric"
          value={form.sortOrder}
          onChange={(e) => setForm({ ...form, sortOrder: e.target.value.replace(/\D/g, '') })}
        />
      </SGrid>
      <SRow role="group" aria-label="Obroci u ovoj dostavi">
        {(slots.data ?? []).map((s) => (
          <Chip
            key={s.id}
            type="button"
            selected={form.slotIds.includes(s.id)}
            onSelectedChange={(on) =>
              setForm({
                ...form,
                slotIds: on ? [...form.slotIds, s.id] : form.slotIds.filter((x) => x !== s.id),
              })
            }
          >
            {s.label}
          </Chip>
        ))}
      </SRow>
    </FormModal>
  );
};

/** The area whose delivery is shown, with its settings and the write permission. */
const useDelivery = () => {
  const canEdit = useCan()('delivery.settings');
  const queryClient = useQueryClient();
  const areas = useQuery({
    queryKey: PLAN_KEYS.serviceAreas,
    queryFn: () => unwrap(api.GET('/v1/admin/service-areas')),
  });
  const [chosenArea, setAreaId] = useState('');
  const areaId = chosenArea || areas.data?.[0]?.id || '';
  const settings = useQuery({
    queryKey: PLAN_KEYS.delivery(areaId),
    queryFn: () =>
      unwrap(
        api.GET('/v1/admin/service-areas/{id}/delivery-settings', {
          params: { path: { id: areaId } },
        }),
      ),
    enabled: !!areaId,
  });
  const onSaved = (d: TDeliverySettings) =>
    queryClient.setQueryData(PLAN_KEYS.delivery(d.serviceArea.id), d);
  const status = (
    <>
      {/* One area needs no choice. */}
      {(areas.data?.length ?? 0) > 1 && (
        <Select
          label="Oblast usluge"
          value={areaId}
          onChange={(e) => setAreaId(e.target.value)}
          options={(areas.data ?? []).map((a) => ({
            value: a.id,
            label: `${a.name} · ${a.cityName}`,
          }))}
        />
      )}
      {settings.isPending && areaId && <Skeleton height={300} />}
      {settings.isError && <Alert tone="danger">{errorMessage(settings.error)}</Alert>}
    </>
  );
  return { canEdit, data: settings.data, onSaved, status };
};

/** Delivery modes offered in an area (spec §11). */
export const DeliveryModes = () => {
  const { canEdit, data, onSaved, status } = useDelivery();
  const [editing, setEditing] = useState<TDeliveryModeSetting | null>(null);
  return (
    <SStack>
      {status}
      {data && (
        <Table caption="Načini dostave">
          <thead>
            <tr>
              <th scope="col">Način</th>
              <th scope="col">Nudi se</th>
              <th scope="col">Min. rok obroka</th>
              <th scope="col">Vreme pripreme</th>
              {canEdit && <th scope="col">Radnje</th>}
            </tr>
          </thead>
          <tbody>
            {data.modes.map((m) => (
              <tr key={m.mode}>
                <th scope="row">{m.label}</th>
                <td>
                  <Badge tone={m.isEnabled ? 'success' : 'neutral'}>
                    {m.configured ? (m.isEnabled ? 'Uključeno' : 'Isključeno') : 'Nije podešeno'}
                  </Badge>
                </td>
                <td>{m.minHoldingHours ? `${m.minHoldingHours} h` : '—'}</td>
                <td>{m.orderLeadHours ? `${m.orderLeadHours} h` : '—'}</td>
                {canEdit && (
                  <td>
                    <Button size="sm" variant="secondary" onClick={() => setEditing(m)}>
                      Izmeni
                    </Button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </Table>
      )}
      {data && editing && (
        <ModeForm
          areaId={data.serviceArea.id}
          mode={editing}
          onSaved={(d) => {
            onSaved(d);
            setEditing(null);
          }}
          onCancel={() => setEditing(null)}
        />
      )}
    </SStack>
  );
};

/** Physical deliveries of a day and their two-hour windows (spec §11). */
export const DeliveryWindows = () => {
  const { canEdit, data, onSaved: store, status } = useDelivery();
  const [periodForm, setPeriodForm] = useState<TDeliveryPeriod | 'new' | null>(null);
  const [windowForm, setWindowForm] = useState<
    (TDeliveryWindow & { periodId: string }) | 'new' | null
  >(null);
  const onSaved = (d: TDeliverySettings) => {
    store(d);
    setPeriodForm(null);
    setWindowForm(null);
  };
  return (
    <SStack>
      {status}
      {data && canEdit && (
        <PageAction>
          <Button variant="secondary" onClick={() => setPeriodForm('new')}>
            Novi period
          </Button>
          {data.periods.length > 0 && (
            <Button onClick={() => setWindowForm('new')}>Novi termin</Button>
          )}
        </PageAction>
      )}
      {data && (
        <>
          {periodForm && (
            <PeriodForm
              areaId={data.serviceArea.id}
              initial={periodForm === 'new' ? null : periodForm}
              onSaved={onSaved}
              onCancel={() => setPeriodForm(null)}
            />
          )}
          {windowForm && (
            <WindowForm
              periods={data.periods}
              initial={windowForm === 'new' ? null : windowForm}
              onSaved={onSaved}
              onCancel={() => setWindowForm(null)}
            />
          )}
          <Table caption="Periodi i termini dostave">
            <thead>
              <tr>
                <th scope="col">Period</th>
                <th scope="col">Način</th>
                <th scope="col">Obroci</th>
                <th scope="col">Termini</th>
                {canEdit && <th scope="col">Radnje</th>}
              </tr>
            </thead>
            <tbody>
              {data.periods.map((p) => (
                <tr key={p.id}>
                  <th scope="row">
                    {p.name} <SMuted>{p.code}</SMuted>
                  </th>
                  <td>{DELIVERY_MODE_LABELS[p.mode as TDeliveryMode]}</td>
                  <td>{p.slotLabels.join(', ')}</td>
                  <td>
                    <SRow>
                      {p.windows.length === 0 && <SMuted>nema</SMuted>}
                      {p.windows.map((w) => (
                        <Chip
                          key={w.id}
                          type="button"
                          disabled={!canEdit}
                          onClick={() => setWindowForm({ ...w, periodId: p.id })}
                          title={`${w.weekdays.length === 7 ? 'svaki dan' : w.weekdays.join(',')} · ${w.maxStops} stajališta`}
                        >
                          {w.label}
                          {w.isActive ? '' : ' (neaktivan)'}
                        </Chip>
                      ))}
                    </SRow>
                  </td>
                  {canEdit && (
                    <td>
                      <Button size="sm" variant="secondary" onClick={() => setPeriodForm(p)}>
                        Izmeni
                      </Button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </Table>
        </>
      )}
    </SStack>
  );
};
