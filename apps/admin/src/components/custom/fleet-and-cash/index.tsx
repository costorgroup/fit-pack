'use client';

import { type TCashShift, unwrap } from '@fitpack/api-client';
import { formatInstant, formatLocalDate } from '@fitpack/contracts';
import { Alert, Badge, Button, Checkbox, Input, Table } from '@fitpack/ui-web';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/lib/api';
import { errorMessage, formatRsd, toDecimal } from '@/lib/catalog';
import { CASH_STATUS_LABELS, DELIVERY_KEYS, minutesText } from '@/lib/delivery';
import { localToday } from '@/lib/kitchen';
import { useCan } from '@/lib/session';
import { SGrid, SMuted, SNum, SStack } from '../catalog-layout';
import { FormModal } from '../form-modal';
import { KitchenPicker } from '../kitchen-picker';
import { PageAction } from '../page-action';

const ShiftRow = ({ shift, onDone }: { shift: TCashShift; onDone: () => void }) => {
  const [counted, setCounted] = useState(shift.driverCountedAmount ?? '');
  const [note, setNote] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const reconcile = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/v1/admin/cash-settlements/{id}/reconcile', {
          params: { path: { id: shift.id! } },
          body: { countedAmount: toDecimal(counted) ?? '', note: note || undefined },
        }),
      ),
    onSuccess: onDone,
  });
  const diff = counted ? Number(toDecimal(counted)) - Number(shift.expectedAmount) : 0;
  return (
    <tr>
      <td>
        {shift.driverName}
        {shift.openStops > 0 && (
          <>
            <br />
            <Badge tone="warning">{shift.openStops} nezavršenih stajališta</Badge>
          </>
        )}
      </td>
      <td>
        <SNum>{formatRsd(shift.expectedAmount)}</SNum>
        <br />
        <SMuted>{shift.collections.length} naplata</SMuted>
      </td>
      <td>
        {shift.driverCountedAmount ? formatRsd(shift.driverCountedAmount) : '—'}
        {shift.driverNote && (
          <>
            <br />
            <SMuted>{shift.driverNote}</SMuted>
          </>
        )}
      </td>
      <td>
        {shift.status === 'SUBMITTED' ? (
          <>
            <Button size="sm" onClick={() => setIsOpen(true)}>
              Usaglasi
            </Button>
            {isOpen && (
              <FormModal
                title={`Gotovina — ${shift.driverName}`}
                description={`Očekivano ${formatRsd(shift.expectedAmount)}. Usaglašena smena se zaključava.`}
                size="md"
                onClose={() => setIsOpen(false)}
                onSubmit={() => reconcile.mutate()}
                submitLabel="Usaglasi i zaključaj"
                submitting={reconcile.isPending}
                submitDisabled={!counted || (diff !== 0 && note.trim().length < 3)}
                error={reconcile.error}
              >
                <Input
                  label="Prebrojano (RSD)"
                  inputMode="decimal"
                  value={counted}
                  onChange={(e) => setCounted(e.target.value)}
                />
                {diff !== 0 && (
                  <Input
                    label={`Objašnjenje razlike (${diff.toFixed(2)} RSD)`}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                  />
                )}
              </FormModal>
            )}
          </>
        ) : shift.status === 'RECONCILED' ? (
          <SMuted>
            {formatRsd(shift.countedAmount)} · razlika {formatRsd(shift.discrepancy)}
            {shift.reconcileNote && <> · {shift.reconcileNote}</>}
            {shift.reconciledAt && <> · {formatInstant(shift.reconciledAt)}</>}
          </SMuted>
        ) : (
          <SMuted>Vozač još nije predao gotovinu.</SMuted>
        )}
      </td>
      <td>
        <Badge
          tone={
            shift.status === 'RECONCILED'
              ? 'success'
              : shift.status === 'SUBMITTED'
                ? 'warning'
                : 'neutral'
          }
        >
          {CASH_STATUS_LABELS[shift.status] ?? shift.status}
        </Badge>
      </td>
    </tr>
  );
};

/** End-of-day cash settlement (spec §13.3). */
export const CashSettlements = () => {
  const queryClient = useQueryClient();
  const [kitchenId, setKitchenId] = useState<string | null>(null);
  const [date, setDate] = useState(localToday);
  const cash = useQuery({
    queryKey: DELIVERY_KEYS.cash(kitchenId, date),
    queryFn: () =>
      unwrap(
        api.GET('/v1/admin/kitchens/{id}/cash-settlements', {
          params: { path: { id: kitchenId! }, query: { date } },
        }),
      ),
    enabled: !!kitchenId && /^\d{4}-\d{2}-\d{2}$/.test(date),
  });
  return (
    <SStack>
      <SGrid>
        <KitchenPicker value={kitchenId} onChange={setKitchenId} />
        <Input label="Dan" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
      </SGrid>
      {cash.error && <Alert tone="danger">{errorMessage(cash.error)}</Alert>}
      {cash.data && (
        <Table caption={`Gotovina ${formatLocalDate(date)}`}>
          <thead>
            <tr>
              <th scope="col">Vozač</th>
              <th scope="col">Očekivano</th>
              <th scope="col">Vozač predao</th>
              <th scope="col">Usaglašavanje</th>
              <th scope="col">Stanje</th>
            </tr>
          </thead>
          <tbody>
            {cash.data.map((s) => (
              <ShiftRow
                key={`${s.driverUserId}-${s.status}`}
                shift={s}
                onDone={() =>
                  void queryClient.invalidateQueries({
                    queryKey: DELIVERY_KEYS.cash(kitchenId, date),
                  })
                }
              />
            ))}
            {cash.data.length === 0 && (
              <tr>
                <td colSpan={5}>
                  <SMuted>Nema vozača sa rutama ili naplatom za ovaj dan.</SMuted>
                </td>
              </tr>
            )}
          </tbody>
        </Table>
      )}
    </SStack>
  );
};

/** Drivers of a kitchen with their delivery times (spec §15.6). */
export const DriverList = () => {
  const canSettings = useCan()('delivery.settings');
  const queryClient = useQueryClient();
  const [kitchenId, setKitchenId] = useState<string | null>(null);
  const drivers = useQuery({
    queryKey: DELIVERY_KEYS.drivers(kitchenId),
    queryFn: () =>
      unwrap(api.GET('/v1/admin/kitchens/{id}/drivers', { params: { path: { id: kitchenId! } } })),
    enabled: !!kitchenId,
  });
  const toggle = useMutation({
    mutationFn: (input: { userId: string; isActive: boolean }) =>
      unwrap(
        api.PUT('/v1/admin/kitchens/{id}/drivers/{userId}', {
          params: { path: { id: kitchenId!, userId: input.userId } },
          body: { isActive: input.isActive },
        }),
      ),
    onSuccess: (data) => queryClient.setQueryData(DELIVERY_KEYS.drivers(kitchenId), data),
  });
  return (
    <SStack>
      <KitchenPicker value={kitchenId} onChange={setKitchenId} />
      {(drivers.error ?? toggle.error) && (
        <Alert tone="danger">{errorMessage(drivers.error ?? toggle.error)}</Alert>
      )}
      {drivers.data && (
        <Table caption="Vozači">
          <thead>
            <tr>
              <th scope="col">Vozač</th>
              <th scope="col">Stanje</th>
              <th scope="col">Dostave</th>
              <th scope="col">Ø po dostavi</th>
              <th scope="col">Ø vožnja</th>
              <th scope="col">Ø na adresi</th>
              <th scope="col">Na vreme</th>
              {canSettings && <th scope="col">Radnja</th>}
            </tr>
          </thead>
          <tbody>
            {drivers.data.map((d) => (
              <tr key={d.userId}>
                <td>
                  {d.name}
                  <br />
                  <SMuted>{d.email}</SMuted>
                </td>
                <td>
                  <Badge tone={d.isActive ? 'success' : 'neutral'}>
                    {d.isActive ? 'Aktivan' : 'Neaktivan'}
                  </Badge>
                </td>
                <td>
                  <SNum>{d.stats.deliveries}</SNum>
                  {d.stats.failed > 0 && <SMuted> · {d.stats.failed} neuspešno</SMuted>}
                </td>
                <td>
                  <SNum>{minutesText(d.stats.avgMinutesPerDelivery)}</SNum>
                </td>
                <td>
                  <SNum>{minutesText(d.stats.avgTravelMinutes)}</SNum>
                </td>
                <td>
                  <SNum>{minutesText(d.stats.avgStopMinutes)}</SNum>
                </td>
                <td>
                  <SNum>{d.stats.onTimePercent === null ? '—' : `${d.stats.onTimePercent} %`}</SNum>
                </td>
                {canSettings && (
                  <td>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => toggle.mutate({ userId: d.userId, isActive: !d.isActive })}
                      loading={toggle.isPending && toggle.variables?.userId === d.userId}
                    >
                      {d.isActive ? 'Deaktiviraj' : 'Aktiviraj'}
                    </Button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </SStack>
  );
};

/** Refrigerated vans of a kitchen. */
export const VehicleList = () => {
  const canSettings = useCan()('delivery.settings');
  const queryClient = useQueryClient();
  const [kitchenId, setKitchenId] = useState<string | null>(null);
  const [isAdding, setIsAdding] = useState(false);
  const [van, setVan] = useState({
    code: '',
    name: '',
    capacity: '40',
    refrigerated: true,
    maxTempC: '5',
  });
  const vehicles = useQuery({
    queryKey: DELIVERY_KEYS.vehicles(kitchenId),
    queryFn: () =>
      unwrap(api.GET('/v1/admin/kitchens/{id}/vehicles', { params: { path: { id: kitchenId! } } })),
    enabled: !!kitchenId,
  });
  const addVan = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/v1/admin/kitchens/{id}/vehicles', {
          params: { path: { id: kitchenId! } },
          body: {
            code: van.code.trim().toUpperCase(),
            name: van.name,
            capacityParcels: Number(van.capacity),
            refrigerated: van.refrigerated,
            maxTempC: van.refrigerated ? (toDecimal(van.maxTempC) ?? undefined) : undefined,
          },
        }),
      ),
    onSuccess: (data) => {
      queryClient.setQueryData(DELIVERY_KEYS.vehicles(kitchenId), data);
      setIsAdding(false);
      setVan({ code: '', name: '', capacity: '40', refrigerated: true, maxTempC: '5' });
    },
  });
  return (
    <SStack>
      {canSettings && kitchenId && (
        <PageAction>
          <Button onClick={() => setIsAdding(true)}>Novo vozilo</Button>
        </PageAction>
      )}
      <KitchenPicker value={kitchenId} onChange={setKitchenId} />
      {vehicles.error && <Alert tone="danger">{errorMessage(vehicles.error)}</Alert>}
      {isAdding && (
        <FormModal
          title="Novo vozilo"
          onClose={() => setIsAdding(false)}
          onSubmit={() => addVan.mutate()}
          submitLabel="Dodaj vozilo"
          submitting={addVan.isPending}
          submitDisabled={van.code.trim().length < 2 || van.name.trim().length < 2 || !van.capacity}
          error={addVan.error}
        >
          <SGrid $min={160}>
            <Input
              label="Oznaka"
              value={van.code}
              onChange={(e) => setVan({ ...van, code: e.target.value })}
            />
            <Input
              label="Naziv"
              value={van.name}
              onChange={(e) => setVan({ ...van, name: e.target.value })}
            />
            <Input
              label="Kapacitet (kutija)"
              inputMode="numeric"
              value={van.capacity}
              onChange={(e) => setVan({ ...van, capacity: e.target.value.replace(/\D/g, '') })}
            />
            <Checkbox
              label="Rashlađeno"
              checked={van.refrigerated}
              onChange={(e) => setVan({ ...van, refrigerated: e.target.checked })}
            />
            {van.refrigerated && (
              <Input
                label="Najviše °C"
                inputMode="decimal"
                value={van.maxTempC}
                onChange={(e) => setVan({ ...van, maxTempC: e.target.value })}
              />
            )}
          </SGrid>
        </FormModal>
      )}
      {vehicles.data && (
        <Table caption="Vozila">
          <thead>
            <tr>
              <th scope="col">Vozilo</th>
              <th scope="col">Kapacitet</th>
              <th scope="col">Hlađenje</th>
            </tr>
          </thead>
          <tbody>
            {vehicles.data.map((v) => (
              <tr key={v.id}>
                <td>
                  {v.name}
                  <br />
                  <SMuted>{v.code}</SMuted>
                </td>
                <td>
                  <SNum>{v.capacityParcels}</SNum> kutija
                </td>
                <td>
                  {v.refrigerated ? (
                    <Badge tone="info">do {v.maxTempC} °C</Badge>
                  ) : (
                    <Badge tone="warning">bez hlađenja</Badge>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </SStack>
  );
};
