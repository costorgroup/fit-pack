'use client';

import { type TDeliveryException, unwrap } from '@fitpack/api-client';
import { formatInstant, formatLocalDate } from '@fitpack/contracts';
import { Alert, Badge, Button, Card, Input, Skeleton, Table } from '@fitpack/ui-web';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/lib/api';
import { errorLines, errorMessage, formatRsd } from '@/lib/catalog';
import {
  DELIVERY_KEYS,
  EXCEPTION_LABELS,
  MODE_LABELS,
  SHIPMENT_STATUS_LABELS,
  shipmentTone,
} from '@/lib/delivery';
import { localToday, plusDays } from '@/lib/kitchen';
import { useCan } from '@/lib/session';
import { SMuted, SNum, SRow, SSectionHeader, SSectionTitle, SStack } from '../catalog-layout';
import { KitchenPicker } from '../kitchen-picker';
import { OperationsReport } from '../operations-report';

const ExceptionRow = ({
  item,
  onDone,
}: {
  item: TDeliveryException;
  onDone: (list: TDeliveryException[]) => void;
}) => {
  const [note, setNote] = useState('');
  const resolve = useMutation({
    mutationFn: (resolution: 'REATTEMPT' | 'DISCARD') =>
      unwrap(
        api.POST('/v1/admin/delivery-exceptions/{id}/resolve', {
          params: { path: { id: item.id } },
          body: { resolution, note },
        }),
      ),
    onSuccess: onDone,
  });
  return (
    <tr>
      <td>
        {item.customer}
        <br />
        <SMuted>
          {item.orderNumber} · {formatLocalDate(item.dispatchDate)}
        </SMuted>
      </td>
      <td>
        <Badge tone="danger">{EXCEPTION_LABELS[item.type] ?? item.type}</Badge>
        {item.note && (
          <>
            <br />
            <SMuted>{item.note}</SMuted>
          </>
        )}
      </td>
      <td>{item.useByAt ? formatInstant(item.useByAt) : '—'}</td>
      <td>
        {item.status === 'OPEN' ? (
          <SStack $gap={3}>
            <Input
              label="Napomena (obavezno)"
              hideLabel
              placeholder="Napomena: dogovor sa kupcem, stanje hrane…"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
            <SRow>
              <Button
                size="sm"
                onClick={() => resolve.mutate('REATTEMPT')}
                disabled={!item.canReattempt || note.trim().length < 3}
                loading={resolve.isPending && resolve.variables === 'REATTEMPT'}
              >
                Ponovna dostava
              </Button>
              <Button
                size="sm"
                variant="danger-soft"
                onClick={() => resolve.mutate('DISCARD')}
                disabled={note.trim().length < 3}
                loading={resolve.isPending && resolve.variables === 'DISCARD'}
              >
                Otpiši hranu
              </Button>
            </SRow>
            {!item.canReattempt && (
              <SMuted>Ponovna dostava nije bezbedna (rok, temperatura ili oštećenje).</SMuted>
            )}
            {resolve.error && <SMuted>{errorMessage(resolve.error)}</SMuted>}
          </SStack>
        ) : (
          <SMuted>
            {item.resolution === 'REATTEMPT' ? 'Ponovna dostava' : 'Otpisano'} ·{' '}
            {item.resolutionNote}
          </SMuted>
        )}
      </td>
    </tr>
  );
};

/** Boxes per dispatch date (spec §7.8, §15.6), delivery exceptions and the daily report. */
export const DeliveryBoard = () => {
  const can = useCan();
  const queryClient = useQueryClient();
  const [kitchenId, setKitchenId] = useState<string | null>(null);
  const [date, setDate] = useState(() => plusDays(localToday(), 1));
  const valid = /^\d{4}-\d{2}-\d{2}$/.test(date);
  const shipments = useQuery({
    queryKey: DELIVERY_KEYS.shipments(kitchenId, date),
    queryFn: () =>
      unwrap(
        api.GET('/v1/admin/kitchens/{id}/shipments', {
          params: { path: { id: kitchenId! }, query: { date } },
        }),
      ),
    enabled: !!kitchenId && valid,
  });
  const exceptions = useQuery({
    queryKey: DELIVERY_KEYS.exceptions(kitchenId),
    queryFn: () =>
      unwrap(
        api.GET('/v1/admin/kitchens/{id}/delivery-exceptions', {
          params: { path: { id: kitchenId! }, query: { status: 'OPEN' } },
        }),
      ),
    enabled: !!kitchenId,
  });
  const plan = useMutation({
    mutationFn: () =>
      unwrap(api.POST('/v1/admin/shipments/plan', { body: { kitchenId: kitchenId!, date } })),
    onSuccess: (data) => {
      queryClient.setQueryData(DELIVERY_KEYS.shipments(kitchenId, date), data);
      void queryClient.invalidateQueries({ queryKey: ['admin', 'operations-report'] });
    },
  });
  const rows = shipments.data ?? [];
  const byWindow = new Map<string, typeof rows>();
  for (const s of rows) byWindow.set(s.windowLabel, [...(byWindow.get(s.windowLabel) ?? []), s]);
  const live = rows.filter((s) => s.status !== 'CANCELLED');
  const canAssign = can('delivery.assign');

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
      {(shipments.error ?? plan.error) && (
        <Alert tone="danger">
          {[errorMessage(shipments.error ?? plan.error), ...errorLines(plan.error)].join(' ')}
        </Alert>
      )}
      {shipments.isPending && kitchenId && <Skeleton height={200} />}
      {shipments.data && (
        <Card as="section" padding="lg" aria-labelledby="boxes">
          <SSectionHeader>
            <div>
              <SSectionTitle id="boxes">Pošiljke za {formatLocalDate(date)}</SSectionTitle>
              <p>
                Jedna kutija po kupcu, danu dostave i terminu. Kutija je spremna tek kad je
                proverena na pakovanju. <SNum>{live.length}</SNum> kutija ·{' '}
                <SNum>{live.filter((s) => s.status === 'READY_FOR_DISPATCH').length}</SNum> spremno
                · pouzeće {formatRsd(live.reduce((n, s) => n + Number(s.codAmount), 0).toFixed(2))}
              </p>
            </div>
            {canAssign && (
              <Button onClick={() => plan.mutate()} loading={plan.isPending}>
                Pripremi pošiljke
              </Button>
            )}
          </SSectionHeader>
          {rows.length === 0 && (
            <SMuted>Još nema pošiljki — pripremite ih iz zaključanih obroka za ovaj datum.</SMuted>
          )}
          {[...byWindow.entries()].map(([window, list]) => (
            <Table key={window} caption={`Termin ${window}`} showCaption>
              <thead>
                <tr>
                  <th scope="col">Kupac</th>
                  <th scope="col">Adresa</th>
                  <th scope="col">Dani</th>
                  <th scope="col">Obroci</th>
                  <th scope="col">Pouzeće</th>
                  <th scope="col">Ruta</th>
                  <th scope="col">Stanje</th>
                </tr>
              </thead>
              <tbody>
                {list.map((s) => (
                  <tr key={s.id}>
                    <td>
                      {s.customer}
                      <br />
                      <SMuted>
                        {s.orderNumber} · {MODE_LABELS[s.deliveryMode] ?? s.deliveryMode}
                      </SMuted>
                    </td>
                    <td>
                      {s.address}
                      {s.deliveryNotes && (
                        <>
                          <br />
                          <SMuted>{s.deliveryNotes}</SMuted>
                        </>
                      )}
                    </td>
                    <td>{s.consumptionDates.map((d) => formatLocalDate(d)).join(', ')}</td>
                    <td>
                      <SNum>{s.mealCount}</SNum>
                      {s.unitCount > 0 && (
                        <SMuted>
                          {' '}
                          · utovar {s.loadedCount}/{s.unitCount}
                        </SMuted>
                      )}
                    </td>
                    <td>
                      {Number(s.codAmount) > 0 ? (
                        <Badge tone={s.codCollected ? 'success' : 'warning'}>
                          {formatRsd(s.codAmount)}
                          {s.codCollected ? ' ✓' : ''}
                        </Badge>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td>{s.routeCode ?? <SMuted>—</SMuted>}</td>
                    <td>
                      <Badge tone={shipmentTone(s.status)}>
                        {SHIPMENT_STATUS_LABELS[s.status] ?? s.status}
                      </Badge>
                      {s.onTime === false && <Badge tone="warning">kasni</Badge>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
          ))}
        </Card>
      )}

      {exceptions.data && exceptions.data.length > 0 && (
        <Card as="section" padding="lg" aria-labelledby="exceptions">
          <SSectionHeader>
            <div>
              <SSectionTitle id="exceptions">Neuspele dostave</SSectionTitle>
              <p>
                Ponovna dostava samo dok traje rok upotrebe i bez problema sa temperaturom ili
                pakovanjem. Nadoknada kupcu je odluka finansija.
              </p>
            </div>
          </SSectionHeader>
          <Table caption="Otvoreni izuzeci">
            <thead>
              <tr>
                <th scope="col">Kupac</th>
                <th scope="col">Razlog</th>
                <th scope="col">Upotrebiti do</th>
                <th scope="col">Odluka</th>
              </tr>
            </thead>
            <tbody>
              {exceptions.data.map((x) => (
                <ExceptionRow
                  key={x.id}
                  item={x}
                  onDone={() => {
                    void queryClient.invalidateQueries({
                      queryKey: DELIVERY_KEYS.exceptions(kitchenId),
                    });
                    void queryClient.invalidateQueries({ queryKey: ['admin', 'shipments'] });
                  }}
                />
              ))}
            </tbody>
          </Table>
        </Card>
      )}

      {kitchenId && valid && <OperationsReport kitchenId={kitchenId} date={date} />}
    </SStack>
  );
};
