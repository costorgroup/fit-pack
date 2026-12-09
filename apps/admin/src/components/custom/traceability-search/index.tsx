'use client';

import { type TLotTrace, unwrap } from '@fitpack/api-client';
import { formatInstant, formatLocalDate } from '@fitpack/contracts';
import { Alert, Badge, Button, Card, Input, Table } from '@fitpack/ui-web';
import { useMutation, useQuery } from '@tanstack/react-query';
import { type FormEvent, useState } from 'react';
import { api } from '@/lib/api';
import { errorLines, errorMessage, formatQty } from '@/lib/catalog';
import { BATCH_STATUS_LABELS, batchTone, LOT_STATUS_LABELS } from '@/lib/kitchen';
import { useCan } from '@/lib/session';
import {
  SMuted,
  SNum,
  SRow,
  SSectionHeader,
  SSectionTitle,
  SStack,
  SToolbar,
} from '../catalog-layout';
import { KitchenPicker } from '../kitchen-picker';

const LotTrace = ({
  trace,
  onQuarantined,
}: {
  trace: TLotTrace;
  onQuarantined: (t: TLotTrace) => void;
}) => {
  const can = useCan();
  const [reason, setReason] = useState('');
  const quarantine = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/v1/admin/stock-lots/{id}/quarantine', {
          params: { path: { id: trace.lotId } },
          body: { reason },
        }),
      ),
    onSuccess: onQuarantined,
  });
  const customers = trace.batches.flatMap((b) => b.customers);
  return (
    <Card as="section" padding="lg" aria-labelledby="lot">
      <SStack $gap={4}>
        <SSectionHeader>
          <div>
            <SSectionTitle id="lot">
              {trace.itemName} · lot {trace.lotCode}
            </SSectionTitle>
            <p>
              {trace.supplierName ?? 'bez dobavljača'} · primljeno {formatInstant(trace.receivedAt)}
              {trace.expiryDate && <> · rok {formatLocalDate(trace.expiryDate)}</>}
            </p>
          </div>
          <Badge tone={trace.status === 'AVAILABLE' ? 'success' : 'danger'}>
            {LOT_STATUS_LABELS[trace.status] ?? trace.status}
          </Badge>
        </SSectionHeader>
        <SMuted>
          Upotrebljen u <SNum>{trace.batches.length}</SNum> serija, <SNum>{customers.length}</SNum>{' '}
          obroka.
        </SMuted>
        {trace.batches.map((b) => (
          <Table key={b.code} caption={`Serija ${b.code}`} showCaption>
            <thead>
              <tr>
                <th scope="col" colSpan={2}>
                  {b.code} · {b.recipeName} · {formatLocalDate(b.productionDate)} ·{' '}
                  {formatQty(b.consumedQuantity, trace.canonicalUnit)}{' '}
                  <Badge tone={batchTone(b.status)}>
                    {BATCH_STATUS_LABELS[b.status] ?? b.status}
                  </Badge>
                </th>
                <th scope="col">Obrok za</th>
                <th scope="col">Dostava</th>
                <th scope="col">Kod</th>
              </tr>
            </thead>
            <tbody>
              {b.customers.map((c) => (
                <tr key={c.unitCode}>
                  <td>{c.customer}</td>
                  <td>
                    <SMuted>
                      {c.orderNumber}
                      {c.email && <> · {c.email}</>}
                    </SMuted>
                  </td>
                  <td>{formatLocalDate(c.consumptionDate)}</td>
                  <td>{formatLocalDate(c.deliveryDate)}</td>
                  <td>
                    <SNum>{c.unitCode}</SNum>
                  </td>
                </tr>
              ))}
              {b.customers.length === 0 && (
                <tr>
                  <td colSpan={5}>
                    <SMuted>Serija još nije spakovana.</SMuted>
                  </td>
                </tr>
              )}
            </tbody>
          </Table>
        ))}
        {quarantine.error && (
          <Alert tone="danger">
            {[errorMessage(quarantine.error), ...errorLines(quarantine.error)].join(' ')}
          </Alert>
        )}
        {trace.status === 'AVAILABLE' && can('stock.adjust') && (
          <SRow>
            <Input
              label="Razlog karantina"
              hideLabel
              placeholder="Razlog (npr. povlačenje dobavljača)"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
            <Button
              variant="danger-soft"
              onClick={() => quarantine.mutate()}
              loading={quarantine.isPending}
              disabled={reason.trim().length < 3}
            >
              Stavi u karantin
            </Button>
          </SRow>
        )}
      </SStack>
    </Card>
  );
};

/** Traceability (spec §12.5): lot → batches → customers, and meal code → exact lots. */
export const TraceabilitySearch = () => {
  const [kitchenId, setKitchenId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [unitCode, setUnitCode] = useState('');
  const [trace, setTrace] = useState<TLotTrace | null>(null);
  const lots = useQuery({
    queryKey: ['admin', 'lot-search', kitchenId, query],
    queryFn: () =>
      unwrap(
        api.GET('/v1/admin/kitchens/{id}/lots', {
          params: { path: { id: kitchenId! }, query: { search: query } },
        }),
      ),
    enabled: !!kitchenId && query.length >= 2,
  });
  const openLot = useMutation({
    mutationFn: (id: string) =>
      unwrap(api.GET('/v1/admin/stock-lots/{id}/trace', { params: { path: { id } } })),
    onSuccess: setTrace,
  });
  const unit = useMutation({
    mutationFn: (code: string) =>
      unwrap(api.GET('/v1/admin/package-units/{code}/trace', { params: { path: { code } } })),
  });
  const submitSearch = (e: FormEvent) => {
    e.preventDefault();
    setQuery(search.trim());
  };
  const submitUnit = (e: FormEvent) => {
    e.preventDefault();
    if (unitCode.trim()) unit.mutate(unitCode.trim().toUpperCase());
  };
  const error = openLot.error ?? unit.error;

  return (
    <SStack>
      <KitchenPicker value={kitchenId} onChange={setKitchenId} />
      {error && <Alert tone="danger">{errorMessage(error)}</Alert>}
      <Card as="section" padding="lg" aria-labelledby="unit">
        <SSectionHeader>
          <div>
            <SSectionTitle id="unit">Od obroka do lota</SSectionTitle>
            <p>Kod sa etikete (npr. reklamacija kupca) pokazuje seriju i tačne lotove sastojaka.</p>
          </div>
        </SSectionHeader>
        <SToolbar onSubmit={submitUnit}>
          <Input
            label="Kod obroka"
            value={unitCode}
            onChange={(e) => setUnitCode(e.target.value)}
            placeholder="U…"
          />
          <Button type="submit" loading={unit.isPending}>
            Prati
          </Button>
        </SToolbar>
        {unit.data && (
          <SStack $gap={3}>
            <p>
              <strong>{unit.data.mealName}</strong> · serija <SNum>{unit.data.batchCode}</SNum> ·
              proizvedeno {formatLocalDate(unit.data.productionDate)} · za{' '}
              {formatLocalDate(unit.data.consumptionDate)}
            </p>
            <Table caption="Lotovi u obroku">
              <thead>
                <tr>
                  <th scope="col">Sastojak</th>
                  <th scope="col">Lot</th>
                  <th scope="col">Dobavljač</th>
                  <th scope="col">Rok</th>
                  <th scope="col">Izdato za seriju</th>
                </tr>
              </thead>
              <tbody>
                {unit.data.lots.map((l) => (
                  <tr key={l.lotId}>
                    <td>{l.itemName}</td>
                    <td>
                      <Button size="sm" variant="ghost" onClick={() => openLot.mutate(l.lotId)}>
                        {l.lotCode}
                      </Button>
                    </td>
                    <td>{l.supplierName ?? '—'}</td>
                    <td>{l.expiryDate ? formatLocalDate(l.expiryDate) : '—'}</td>
                    <td>
                      <SNum>{formatQty(l.quantity, l.canonicalUnit)}</SNum>
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </SStack>
        )}
      </Card>

      <Card as="section" padding="lg" aria-labelledby="lots">
        <SSectionHeader>
          <div>
            <SSectionTitle id="lots">Od lota do kupca</SSectionTitle>
            <p>Pretraga po šifri lota ili nazivu namirnice (npr. pri povlačenju robe).</p>
          </div>
        </SSectionHeader>
        <SToolbar onSubmit={submitSearch}>
          <Input
            label="Lot ili namirnica"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <Button type="submit" loading={lots.isFetching}>
            Traži
          </Button>
        </SToolbar>
        {lots.data && (
          <Table caption="Pronađeni lotovi">
            <thead>
              <tr>
                <th scope="col">Lot</th>
                <th scope="col">Stavka</th>
                <th scope="col">Dobavljač</th>
                <th scope="col">Primljeno</th>
              </tr>
            </thead>
            <tbody>
              {lots.data.map((l) => (
                <tr key={l.lotId}>
                  <td>
                    <Button size="sm" variant="ghost" onClick={() => openLot.mutate(l.lotId)}>
                      {l.lotCode}
                    </Button>
                  </td>
                  <td>{l.itemName}</td>
                  <td>{l.supplierName ?? '—'}</td>
                  <td>{formatInstant(l.receivedAt)}</td>
                </tr>
              ))}
              {lots.data.length === 0 && (
                <tr>
                  <td colSpan={4}>
                    <SMuted>Nema rezultata.</SMuted>
                  </td>
                </tr>
              )}
            </tbody>
          </Table>
        )}
      </Card>
      {trace && (
        <LotTrace key={trace.lotId + trace.status} trace={trace} onQuarantined={setTrace} />
      )}
    </SStack>
  );
};
